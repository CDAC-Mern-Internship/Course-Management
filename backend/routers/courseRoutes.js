const express = require("express");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken);

// POST /course/add (Admin)
router.post("/add", checkAdmin, async (req, res) => {
  try {
    const courseName = req.body.courseName || req.body.course_name;
    const description = req.body.description || null;
    const startDate = req.body.startDate || req.body.start_date;
    const endDate = req.body.endDate || req.body.end_date;
    const hours = Number(req.body.totalPlannedHours || req.body.total_planned_hours);
    const status = (req.body.status || "upcoming").toLowerCase();

    if (!courseName || !startDate || !endDate || !hours) {
      return res.status(400).json(error("courseName, startDate, endDate, and totalPlannedHours are required"));
    }
    if (endDate < startDate) {
      return res.status(400).json(error("endDate cannot be earlier than startDate"));
    }
    if (hours <= 0) {
      return res.status(400).json(error("totalPlannedHours must be a positive number"));
    }

    const [result] = await db.execute(
      "INSERT INTO courses (course_name, description, start_date, end_date, total_planned_hours, status) VALUES (?, ?, ?, ?, ?, ?)",
      [courseName, description, startDate, endDate, hours, status]
    );
    const [rows] = await db.execute("SELECT * FROM courses WHERE course_id = ?", [result.insertId]);
    res.status(201).json(success("Course created successfully", rows[0]));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// GET /course/all (Admin, Staff)
router.get("/all", async (req, res) => {
  try {
    const [rows] = await db.execute("SELECT * FROM courses ORDER BY course_id ASC");
    res.json(success("Courses fetched successfully", rows));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// GET /course/:courseId (Admin, Staff)
router.get("/:courseId", async (req, res) => {
  try {
    const [rows] = await db.execute("SELECT * FROM courses WHERE course_id = ?", [req.params.courseId]);
    if (rows.length === 0) return res.status(404).json(error("Course not found"));
    res.json(success("Course fetched successfully", rows[0]));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// PUT /course/:courseId (Admin)
router.put("/:courseId", checkAdmin, async (req, res) => {
  try {
    const id = req.params.courseId;
    const [rows] = await db.execute("SELECT * FROM courses WHERE course_id = ?", [id]);
    if (rows.length === 0) return res.status(404).json(error("Course not found"));

    const old = rows[0];
    const courseName = req.body.courseName || req.body.course_name || old.course_name;
    const description = req.body.description !== undefined ? req.body.description : old.description;
    const startDate = req.body.startDate || req.body.start_date || old.start_date;
    const endDate = req.body.endDate || req.body.end_date || old.end_date;
    const hours = Number(req.body.totalPlannedHours || req.body.total_planned_hours || old.total_planned_hours);
    const status = (req.body.status || old.status).toLowerCase();

    if (endDate < startDate) return res.status(400).json(error("endDate cannot be earlier than startDate"));
    if (hours <= 0) return res.status(400).json(error("totalPlannedHours must be a positive number"));

    await db.execute(
      "UPDATE courses SET course_name=?, description=?, start_date=?, end_date=?, total_planned_hours=?, status=? WHERE course_id=?",
      [courseName, description, startDate, endDate, hours, status, id]
    );
    const [updated] = await db.execute("SELECT * FROM courses WHERE course_id = ?", [id]);
    res.json(success("Course updated successfully", updated[0]));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// DELETE /course/:courseId (Admin)
router.delete("/:courseId", checkAdmin, async (req, res) => {
  try {
    const id = Number(req.params.courseId);
    const [rows] = await db.execute("SELECT course_id FROM courses WHERE course_id = ?", [id]);
    if (rows.length === 0) return res.status(404).json(error("Course not found"));

    const [[mods]] = await db.execute("SELECT COUNT(*) AS count FROM modules WHERE course_id = ?", [id]);
    const [[scheds]] = await db.execute("SELECT COUNT(*) AS count FROM schedules WHERE course_id = ?", [id]);
    const [[weekly]] = await db.execute("SELECT COUNT(*) AS count FROM weekly_schedules WHERE course_id = ?", [id]);
    if (mods.count > 0 || scheds.count > 0 || weekly.count > 0) {
      return res.status(409).json(error("Cannot delete course because modules, schedules, or weekly plans depend on it"));
    }

    await db.execute("DELETE FROM courses WHERE course_id = ?", [id]);
    res.json(success("Course deleted successfully", { course_id: id }));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

module.exports = router;
