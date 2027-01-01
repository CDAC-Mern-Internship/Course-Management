const express = require("express");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken);

const validStatuses = ["upcoming", "ongoing", "completed"];
const isValidDate = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(new Date(d + "T00:00:00Z").getTime());

// POST /course/add (Admin)
router.post("/add", checkAdmin, async (req, res, next) => {
  try {
    const courseName = (req.body.courseName || req.body.course_name || "").trim();
    const description = req.body.description || null;
    const startDate = req.body.startDate || req.body.start_date;
    const endDate = req.body.endDate || req.body.end_date;
    const hours = Number(req.body.totalPlannedHours || req.body.total_planned_hours);
    const status = (req.body.status || "upcoming").trim().toLowerCase();

    if (!courseName || !startDate || !endDate || !hours) {
      return res.status(400).json(error("courseName, startDate, endDate, and totalPlannedHours are required"));
    }
    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return res.status(400).json(error("Dates must be valid in YYYY-MM-DD format"));
    }
    if (endDate < startDate) {
      return res.status(400).json(error("endDate cannot be earlier than startDate"));
    }
    if (!Number.isFinite(hours) || hours <= 0) {
      return res.status(400).json(error("totalPlannedHours must be a positive number"));
    }
    if (!validStatuses.includes(status)) {
      return res.status(400).json(error("Status must be upcoming, ongoing, or completed"));
    }

    const [result] = await db.execute(
      "INSERT INTO courses (course_name, description, start_date, end_date, total_planned_hours, status) VALUES (?, ?, ?, ?, ?, ?)",
      [courseName, description, startDate, endDate, hours, status]
    );
    const [rows] = await db.execute("SELECT * FROM courses WHERE course_id = ?", [result.insertId]);
    res.status(201).json(success("Course created successfully", rows[0]));
  } catch (err) {
    next(err);
  }
});

// GET /course/all (Admin, Staff)
router.get("/all", async (req, res, next) => {
  try {
    const [rows] = await db.execute("SELECT * FROM courses ORDER BY course_id ASC");
    res.json(success("Courses fetched successfully", rows));
  } catch (err) {
    next(err);
  }
});

// GET /course/:courseId (Admin, Staff)
router.get("/:courseId", async (req, res, next) => {
  try {
    const courseId = Number(req.params.courseId);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json(error("Invalid course ID"));
    }
    const [rows] = await db.execute("SELECT * FROM courses WHERE course_id = ?", [courseId]);
    if (rows.length === 0) {
      return res.status(404).json(error("Course not found"));
    }
    res.json(success("Course fetched successfully", rows[0]));
  } catch (err) {
    next(err);
  }
});

// PUT /course/:courseId (Admin)
router.put("/:courseId", checkAdmin, async (req, res, next) => {
  try {
    const courseId = Number(req.params.courseId);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json(error("Invalid course ID"));
    }

    const [rows] = await db.execute("SELECT * FROM courses WHERE course_id = ?", [courseId]);
    if (rows.length === 0) {
      return res.status(404).json(error("Course not found"));
    }

    const old = rows[0];
    const courseName =
      req.body.courseName !== undefined || req.body.course_name !== undefined
        ? (req.body.courseName || req.body.course_name || "").trim()
        : old.course_name;
    const description = req.body.description !== undefined ? req.body.description : old.description;
    const startDate = req.body.startDate || req.body.start_date || old.start_date;
    const endDate = req.body.endDate || req.body.end_date || old.end_date;
    const hours =
      req.body.totalPlannedHours !== undefined || req.body.total_planned_hours !== undefined
        ? Number(req.body.totalPlannedHours ?? req.body.total_planned_hours)
        : Number(old.total_planned_hours);
    const status = req.body.status ? req.body.status.trim().toLowerCase() : old.status;

    if (!courseName) return res.status(400).json(error("courseName cannot be empty"));
    if (!isValidDate(startDate) || !isValidDate(endDate)) return res.status(400).json(error("Dates must be valid in YYYY-MM-DD format"));
    if (endDate < startDate) return res.status(400).json(error("endDate cannot be earlier than startDate"));
    if (!Number.isFinite(hours) || hours <= 0) return res.status(400).json(error("totalPlannedHours must be a positive number"));
    if (!validStatuses.includes(status)) return res.status(400).json(error("Status must be upcoming, ongoing, or completed"));

    await db.execute(
      "UPDATE courses SET course_name=?, description=?, start_date=?, end_date=?, total_planned_hours=?, status=? WHERE course_id=?",
      [courseName, description, startDate, endDate, hours, status, courseId]
    );
    const [updated] = await db.execute("SELECT * FROM courses WHERE course_id = ?", [courseId]);
    res.json(success("Course updated successfully", updated[0]));
  } catch (err) {
    next(err);
  }
});

// DELETE /course/:courseId (Admin)
router.delete("/:courseId", checkAdmin, async (req, res, next) => {
  try {
    const courseId = Number(req.params.courseId);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json(error("Invalid course ID"));
    }

    const [rows] = await db.execute("SELECT course_id FROM courses WHERE course_id = ?", [courseId]);
    if (rows.length === 0) {
      return res.status(404).json(error("Course not found"));
    }

    const [[mods]] = await db.execute("SELECT COUNT(*) AS count FROM modules WHERE course_id = ?", [courseId]);
    const [[scheds]] = await db.execute("SELECT COUNT(*) AS count FROM schedules WHERE course_id = ?", [courseId]);
    const [[weekly]] = await db.execute("SELECT COUNT(*) AS count FROM weekly_schedules WHERE course_id = ?", [courseId]);

    if (mods.count > 0 || scheds.count > 0 || weekly.count > 0) {
      return res.status(409).json(error("Cannot delete course because modules, schedules, or weekly plans depend on it"));
    }

    await db.execute("DELETE FROM courses WHERE course_id = ?", [courseId]);
    res.json(success("Course deleted successfully", { course_id: courseId }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
