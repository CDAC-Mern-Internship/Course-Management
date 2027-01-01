const express = require("express");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken);

const validStatuses = ["upcoming", "ongoing", "completed"];

// POST /module/add (Admin)
router.post("/add", checkAdmin, async (req, res, next) => {
  try {
    const courseId = Number(req.body.courseId || req.body.course_id);
    const moduleName = (req.body.moduleName || req.body.module_name || "").trim();
    const description = req.body.description || null;
    const hours = Number(req.body.plannedHours || req.body.planned_hours);
    const status = (req.body.status || "upcoming").trim().toLowerCase();

    if (!Number.isInteger(courseId) || courseId <= 0 || !moduleName || !hours) {
      return res.status(400).json(error("courseId, moduleName, and plannedHours are required"));
    }
    if (!Number.isFinite(hours) || hours <= 0) {
      return res.status(400).json(error("plannedHours must be a positive number"));
    }
    if (!validStatuses.includes(status)) {
      return res.status(400).json(error("Status must be upcoming, ongoing, or completed"));
    }

    const [courses] = await db.execute("SELECT course_id FROM courses WHERE course_id = ?", [courseId]);
    if (courses.length === 0) {
      return res.status(404).json(error("Course not found"));
    }

    const [result] = await db.execute(
      "INSERT INTO modules (course_id, module_name, description, planned_hours, status) VALUES (?, ?, ?, ?, ?)",
      [courseId, moduleName, description, hours, status]
    );
    const [rows] = await db.execute(
      "SELECT m.*, c.course_name FROM modules m JOIN courses c ON m.course_id = c.course_id WHERE m.module_id = ?",
      [result.insertId]
    );
    res.status(201).json(success("Module created successfully", rows[0]));
  } catch (err) {
    next(err);
  }
});

// GET /module/course/:courseId (Admin, Staff)
router.get("/course/:courseId", async (req, res, next) => {
  try {
    const courseId = Number(req.params.courseId);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return res.status(400).json(error("Invalid course ID"));
    }
    const [courses] = await db.execute("SELECT course_id FROM courses WHERE course_id = ?", [courseId]);
    if (courses.length === 0) {
      return res.status(404).json(error("Course not found"));
    }
    const [rows] = await db.execute(
      "SELECT m.*, c.course_name FROM modules m JOIN courses c ON m.course_id = c.course_id WHERE m.course_id = ? ORDER BY m.module_id ASC",
      [courseId]
    );
    res.json(success("Modules fetched successfully", rows));
  } catch (err) {
    next(err);
  }
});

// GET /module/:moduleId (Admin, Staff)
router.get("/:moduleId", async (req, res, next) => {
  try {
    const moduleId = Number(req.params.moduleId);
    if (!Number.isInteger(moduleId) || moduleId <= 0) {
      return res.status(400).json(error("Invalid module ID"));
    }
    const [rows] = await db.execute(
      "SELECT m.*, c.course_name FROM modules m JOIN courses c ON m.course_id = c.course_id WHERE m.module_id = ?",
      [moduleId]
    );
    if (rows.length === 0) {
      return res.status(404).json(error("Module not found"));
    }
    res.json(success("Module fetched successfully", rows[0]));
  } catch (err) {
    next(err);
  }
});

// PUT /module/:moduleId (Admin)
router.put("/:moduleId", checkAdmin, async (req, res, next) => {
  try {
    const moduleId = Number(req.params.moduleId);
    if (!Number.isInteger(moduleId) || moduleId <= 0) {
      return res.status(400).json(error("Invalid module ID"));
    }

    const [rows] = await db.execute("SELECT * FROM modules WHERE module_id = ?", [moduleId]);
    if (rows.length === 0) {
      return res.status(404).json(error("Module not found"));
    }

    const old = rows[0];
    const courseId =
      req.body.courseId !== undefined || req.body.course_id !== undefined
        ? Number(req.body.courseId ?? req.body.course_id)
        : old.course_id;
    const moduleName =
      req.body.moduleName !== undefined || req.body.module_name !== undefined
        ? (req.body.moduleName || req.body.module_name || "").trim()
        : old.module_name;
    const description = req.body.description !== undefined ? req.body.description : old.description;
    const hours =
      req.body.plannedHours !== undefined || req.body.planned_hours !== undefined
        ? Number(req.body.plannedHours ?? req.body.planned_hours)
        : Number(old.planned_hours);
    const status = req.body.status ? req.body.status.trim().toLowerCase() : old.status;

    if (!Number.isInteger(courseId) || courseId <= 0) return res.status(400).json(error("Invalid courseId"));
    const [courses] = await db.execute("SELECT course_id FROM courses WHERE course_id = ?", [courseId]);
    if (courses.length === 0) return res.status(404).json(error("Course not found"));
    if (!moduleName) return res.status(400).json(error("moduleName cannot be empty"));
    if (!Number.isFinite(hours) || hours <= 0) return res.status(400).json(error("plannedHours must be a positive number"));
    if (!validStatuses.includes(status)) return res.status(400).json(error("Status must be upcoming, ongoing, or completed"));

    await db.execute(
      "UPDATE modules SET course_id=?, module_name=?, description=?, planned_hours=?, status=? WHERE module_id=?",
      [courseId, moduleName, description, hours, status, moduleId]
    );
    const [updated] = await db.execute(
      "SELECT m.*, c.course_name FROM modules m JOIN courses c ON m.course_id = c.course_id WHERE m.module_id = ?",
      [moduleId]
    );
    res.json(success("Module updated successfully", updated[0]));
  } catch (err) {
    next(err);
  }
});

// DELETE /module/:moduleId (Admin)
router.delete("/:moduleId", checkAdmin, async (req, res, next) => {
  try {
    const moduleId = Number(req.params.moduleId);
    if (!Number.isInteger(moduleId) || moduleId <= 0) {
      return res.status(400).json(error("Invalid module ID"));
    }

    const [rows] = await db.execute("SELECT module_id FROM modules WHERE module_id = ?", [moduleId]);
    if (rows.length === 0) {
      return res.status(404).json(error("Module not found"));
    }

    const [[scheds]] = await db.execute("SELECT COUNT(*) AS count FROM schedules WHERE module_id = ?", [moduleId]);
    const [[weekly]] = await db.execute("SELECT COUNT(*) AS count FROM weekly_schedules WHERE module_id = ?", [moduleId]);

    if (scheds.count > 0 || weekly.count > 0) {
      return res.status(409).json(error("Cannot delete module because schedules or weekly plans depend on it"));
    }

    await db.execute("DELETE FROM modules WHERE module_id = ?", [moduleId]);
    res.json(success("Module deleted successfully", { module_id: moduleId }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
