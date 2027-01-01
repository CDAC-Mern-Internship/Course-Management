const express = require("express");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin, checkStaff } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken);

// Add assigned_staff array to each schedule
async function attachStaff(list) {
  for (const s of list) {
    const [staff] = await db.execute(
      `SELECT u.user_id AS staff_id, u.name, u.email
       FROM schedule_staff ss JOIN users u ON ss.staff_id = u.user_id
       WHERE ss.schedule_id = ?`,
      [s.schedule_id]
    );
    s.assigned_staff = staff;
  }
  return list;
}

// Check staff is active and has no overlapping schedule
async function checkStaffClash(conn, staffIds, date, start, end, excludeId = 0) {
  for (const id of staffIds) {
    const [u] = await conn.execute("SELECT name, role, status FROM users WHERE user_id = ?", [id]);
    if (u.length === 0) return { code: 404, msg: `Staff member with ID ${id} not found` };
    if (u[0].role !== "staff") return { code: 400, msg: `User ID ${id} is not a staff member` };
    if (u[0].status !== "active") return { code: 400, msg: `Staff member "${u[0].name}" is inactive and cannot be assigned` };

    const [clash] = await conn.execute(
      `SELECT s.start_time, s.end_time FROM schedules s JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
       WHERE ss.staff_id = ? AND s.schedule_date = ? AND s.schedule_id != ?
         AND s.status != 'cancelled' AND s.start_time < ? AND s.end_time > ?`,
      [id, date, excludeId, end, start]
    );
    if (clash.length > 0) {
      return {
        code: 409,
        msg: `Schedule conflict: staff member "${u[0].name}" is already assigned on ${date} from ${clash[0].start_time} to ${clash[0].end_time}`,
      };
    }
  }
  return null;
}

// Turn "09:00" into "09:00:00"
function fixTime(t) {
  if (!t) return null;
  return t.length === 5 ? t + ":00" : t;
}

// POST /schedule/add (Admin)
router.post("/add", checkAdmin, async (req, res) => {
  const conn = await db.getConnection();
  try {
    const courseId = Number(req.body.courseId || req.body.course_id);
    const moduleId = Number(req.body.moduleId || req.body.module_id);
    const date = req.body.scheduleDate || req.body.schedule_date;
    const start = fixTime(req.body.startTime || req.body.start_time);
    const end = fixTime(req.body.endTime || req.body.end_time);
    const type = (req.body.sessionType || req.body.session_type || "").toLowerCase();
    const topic = req.body.topic || null;
    const status = (req.body.status || "scheduled").toLowerCase();
    const staffIds = req.body.staffIds || req.body.staff_ids;

    if (!courseId || !moduleId) return res.status(400).json(error("Valid courseId and moduleId are required"));
    if (!date) return res.status(400).json(error("scheduleDate must be a valid date (YYYY-MM-DD)"));
    if (!start || !end || end <= start) return res.status(400).json(error("endTime must be later than startTime"));
    if (!Array.isArray(staffIds) || staffIds.length === 0) return res.status(400).json(error("staffIds must be a non-empty array of valid staff IDs"));
    if (new Set(staffIds).size !== staffIds.length) return res.status(400).json(error("staffIds must contain unique valid positive integers"));

    await conn.beginTransaction();
    const [mod] = await conn.execute("SELECT course_id FROM modules WHERE module_id = ?", [moduleId]);
    if (mod.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Module not found"));
    }
    if (mod[0].course_id !== courseId) {
      await conn.rollback();
      return res.status(400).json(error("Selected module does not belong to this course"));
    }

    const problem = await checkStaffClash(conn, staffIds, date, start, end);
    if (problem) {
      await conn.rollback();
      return res.status(problem.code).json(error(problem.msg));
    }

    const [result] = await conn.execute(
      `INSERT INTO schedules (course_id, module_id, staff_id, schedule_date, start_time, end_time, session_type, topic, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [courseId, moduleId, staffIds[0], date, start, end, type, topic, status, req.user.user_id]
    );
    for (const id of staffIds) {
      await conn.execute("INSERT INTO schedule_staff (schedule_id, staff_id) VALUES (?, ?)", [result.insertId, id]);
    }
    await conn.commit();

    const [rows] = await db.execute(
      `SELECT s.*, c.course_name, m.module_name FROM schedules s
       JOIN courses c ON s.course_id = c.course_id JOIN modules m ON s.module_id = m.module_id
       WHERE s.schedule_id = ?`,
      [result.insertId]
    );
    res.status(201).json(success("Daily schedule created successfully", (await attachStaff(rows))[0]));
  } catch (err) {
    await conn.rollback();
    res.status(500).json(error("Internal server error"));
  } finally {
    conn.release();
  }
});

// GET /schedule/all (Admin)
router.get("/all", checkAdmin, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT s.*, c.course_name, m.module_name FROM schedules s
       JOIN courses c ON s.course_id = c.course_id JOIN modules m ON s.module_id = m.module_id
       ORDER BY s.schedule_date ASC, s.start_time ASC`
    );
    res.json(success("Schedules fetched successfully", await attachStaff(rows)));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// GET /schedule/my (Staff)
router.get("/my", checkStaff, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT s.*, c.course_name, m.module_name FROM schedules s
       JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
       JOIN courses c ON s.course_id = c.course_id JOIN modules m ON s.module_id = m.module_id
       WHERE ss.staff_id = ? ORDER BY s.schedule_date ASC, s.start_time ASC`,
      [req.user.user_id]
    );
    res.json(success("Your schedules fetched successfully", await attachStaff(rows)));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// GET /schedule/:scheduleId (Admin, or assigned Staff)
router.get("/:scheduleId", async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT s.*, c.course_name, m.module_name FROM schedules s
       JOIN courses c ON s.course_id = c.course_id JOIN modules m ON s.module_id = m.module_id
       WHERE s.schedule_id = ?`,
      [req.params.scheduleId]
    );
    if (rows.length === 0) return res.status(404).json(error("Schedule not found"));

    await attachStaff(rows);
    const isAssigned = rows[0].assigned_staff.some((s) => s.staff_id === req.user.user_id);
    if (req.user.role === "staff" && !isAssigned) {
      return res.status(403).json(error("Access denied. You are not assigned to this schedule"));
    }
    res.json(success("Schedule fetched successfully", rows[0]));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// PUT /schedule/:scheduleId (Admin)
router.put("/:scheduleId", checkAdmin, async (req, res) => {
  const conn = await db.getConnection();
  try {
    const id = req.params.scheduleId;
    await conn.beginTransaction();

    const [rows] = await conn.execute("SELECT * FROM schedules WHERE schedule_id = ?", [id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Schedule not found"));
    }
    const [[logs]] = await conn.execute("SELECT COUNT(*) AS count FROM teaching_logs WHERE schedule_id = ?", [id]);
    if (logs.count > 0) {
      await conn.rollback();
      return res.status(409).json(error("Cannot update schedule because teaching logs already exist for it"));
    }

    const old = rows[0];
    const courseId = Number(req.body.courseId || req.body.course_id || old.course_id);
    const moduleId = Number(req.body.moduleId || req.body.module_id || old.module_id);
    const date = req.body.scheduleDate || req.body.schedule_date || old.schedule_date;
    const start = fixTime(req.body.startTime || req.body.start_time) || old.start_time;
    const end = fixTime(req.body.endTime || req.body.end_time) || old.end_time;
    const type = (req.body.sessionType || req.body.session_type || old.session_type).toLowerCase();
    const topic = req.body.topic !== undefined ? req.body.topic : old.topic;
    const status = (req.body.status || old.status).toLowerCase();

    if (end <= start) {
      await conn.rollback();
      return res.status(400).json(error("endTime must be later than startTime"));
    }

    let staffIds = req.body.staffIds || req.body.staff_ids;
    const changeStaff = staffIds !== undefined;
    if (!changeStaff) {
      const [cur] = await conn.execute("SELECT staff_id FROM schedule_staff WHERE schedule_id = ?", [id]);
      staffIds = cur.map((r) => r.staff_id);
    }

    if (status !== "cancelled") {
      const problem = await checkStaffClash(conn, staffIds, date, start, end, id);
      if (problem) {
        await conn.rollback();
        return res.status(problem.code).json(error(problem.msg));
      }
    }

    await conn.execute(
      `UPDATE schedules SET course_id=?, module_id=?, staff_id=?, schedule_date=?, start_time=?, end_time=?, session_type=?, topic=?, status=? WHERE schedule_id=?`,
      [courseId, moduleId, staffIds[0] || old.staff_id, date, start, end, type, topic, status, id]
    );
    if (changeStaff) {
      await conn.execute("DELETE FROM schedule_staff WHERE schedule_id = ?", [id]);
      for (const sId of staffIds) {
        await conn.execute("INSERT INTO schedule_staff (schedule_id, staff_id) VALUES (?, ?)", [id, sId]);
      }
    }
    await conn.commit();

    const [updated] = await db.execute(
      `SELECT s.*, c.course_name, m.module_name FROM schedules s
       JOIN courses c ON s.course_id = c.course_id JOIN modules m ON s.module_id = m.module_id
       WHERE s.schedule_id = ?`,
      [id]
    );
    res.json(success("Schedule updated successfully", (await attachStaff(updated))[0]));
  } catch (err) {
    await conn.rollback();
    res.status(500).json(error("Internal server error"));
  } finally {
    conn.release();
  }
});

// DELETE /schedule/:scheduleId (Admin)
router.delete("/:scheduleId", checkAdmin, async (req, res) => {
  const conn = await db.getConnection();
  try {
    const id = Number(req.params.scheduleId);
    await conn.beginTransaction();

    const [rows] = await conn.execute("SELECT schedule_id FROM schedules WHERE schedule_id = ?", [id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Schedule not found"));
    }
    const [[logs]] = await conn.execute("SELECT COUNT(*) AS count FROM teaching_logs WHERE schedule_id = ?", [id]);
    if (logs.count > 0) {
      await conn.rollback();
      return res.status(409).json(error("Cannot delete schedule because teaching logs exist for it"));
    }

    await conn.execute("DELETE FROM schedule_staff WHERE schedule_id = ?", [id]);
    await conn.execute("DELETE FROM schedules WHERE schedule_id = ?", [id]);
    await conn.commit();
    res.json(success("Schedule deleted successfully", { schedule_id: id }));
  } catch (err) {
    await conn.rollback();
    res.status(500).json(error("Internal server error"));
  } finally {
    conn.release();
  }
});

module.exports = router;
