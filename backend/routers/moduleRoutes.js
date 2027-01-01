const express = require("express");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken);

// POST /module/add (Admin)
router.post("/add", checkAdmin, async (req, res) => {
  try {
    const courseId = Number(req.body.courseId || req.body.course_id);
    const moduleName = req.body.moduleName || req.body.module_name;
    const description = req.body.description || null;
    const hours = Number(req.body.plannedHours || req.body.planned_hours);
    const status = (req.body.status || "upcoming").toLowerCase();

    if (!courseId || !moduleName || !hours) {
      return res.status(400).json(error("courseId, moduleName, and plannedHours are required"));
    }
    if (hours <= 0) {
      return res.status(400).json(error("plannedHours must be a positive number"));
    }

    const [courses] = await db.execute("SELECT course_id FROM courses WHERE course_id = ?", [courseId]);
    if (courses.length === 0) return res.status(404).json(error("Course not found"));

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
    res.status(500).json(error("Internal server error"));
  }
});

// GET /module/course/:courseId (Admin, Staff)
router.get("/course/:courseId", async (req, res) => {
  try {
    const [courses] = await db.execute("SELECT course_id FROM courses WHERE course_id = ?", [req.params.courseId]);
    if (courses.length === 0) return res.status(404).json(error("Course not found"));

    const [rows] = await db.execute(
      "SELECT m.*, c.course_name FROM modules m JOIN courses c ON m.course_id = c.course_id WHERE m.course_id = ? ORDER BY m.module_id ASC",
      [req.params.courseId]
    );
    res.json(success("Modules fetched successfully", rows));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// GET /module/:moduleId (Admin, Staff)
router.get("/:moduleId", async (req, res) => {
  try {
    const [rows] = await db.execute(
      "SELECT m.*, c.course_name FROM modules m JOIN courses c ON m.course_id = c.course_id WHERE m.module_id = ?",
      [req.params.moduleId]
    );
    if (rows.length === 0) return res.status(404).json(error("Module not found"));
    res.json(success("Module fetched successfully", rows[0]));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// PUT /module/:moduleId (Admin)
router.put("/:moduleId", checkAdmin, async (req, res) => {
  try {
    const id = req.params.moduleId;
    const [rows] = await db.execute("SELECT * FROM modules WHERE module_id = ?", [id]);
    if (rows.length === 0) return res.status(404).json(error("Module not found"));

    const old = rows[0];
    const courseId = Number(req.body.courseId || req.body.course_id || old.course_id);
    const moduleName = req.body.moduleName || req.body.module_name || old.module_name;
    const description = req.body.description !== undefined ? req.body.description : old.description;
    const hours = Number(req.body.plannedHours || req.body.planned_hours || old.planned_hours);
    const status = (req.body.status || old.status).toLowerCase();

    if (hours <= 0) return res.status(400).json(error("plannedHours must be a positive number"));

    await db.execute(
      "UPDATE modules SET course_id=?, module_name=?, description=?, planned_hours=?, status=? WHERE module_id=?",
      [courseId, moduleName, description, hours, status, id]
    );
    const [updated] = await db.execute(
      "SELECT m.*, c.course_name FROM modules m JOIN courses c ON m.course_id = c.course_id WHERE m.module_id = ?",
      [id]
    );
    res.json(success("Module updated successfully", updated[0]));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// DELETE /module/:moduleId (Admin)
router.delete("/:moduleId", checkAdmin, async (req, res) => {
  try {
    const id = Number(req.params.moduleId);
    const [rows] = await db.execute("SELECT module_id FROM modules WHERE module_id = ?", [id]);
    if (rows.length === 0) return res.status(404).json(error("Module not found"));

    const [[scheds]] = await db.execute("SELECT COUNT(*) AS count FROM schedules WHERE module_id = ?", [id]);
    const [[weekly]] = await db.execute("SELECT COUNT(*) AS count FROM weekly_schedules WHERE module_id = ?", [id]);
    if (scheds.count > 0 || weekly.count > 0) {
      return res.status(409).json(error("Cannot delete module because schedules or weekly plans depend on it"));
    }

    await db.execute("DELETE FROM modules WHERE module_id = ?", [id]);
    res.json(success("Module deleted successfully", { module_id: id }));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

module.exports = router;
