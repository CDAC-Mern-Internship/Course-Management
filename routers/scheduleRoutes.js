const express = require("express");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin, checkStaff } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken);

const validSessionTypes = ["theory", "lab", "practical"];
const validStatuses = ["scheduled", "completed", "missed", "cancelled"];
const isValidDate = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(new Date(d + "T00:00:00Z").getTime()) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
const fixTime = (t) => (typeof t === "string" && /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/.test(t.trim()) ? (t.trim().length === 5 ? t.trim() + ":00" : t.trim()) : null);

async function attachStaff(list) {
  for (const s of list) {
    const [staff] = await db.execute(
      `SELECT u.user_id AS staff_id, u.name, u.email, u.designation, u.status
       FROM schedule_staff ss JOIN users u ON ss.staff_id = u.user_id
       WHERE ss.schedule_id = ? ORDER BY u.user_id ASC`,
      [s.schedule_id]
    );
    s.assigned_staff = staff;
  }
  return list;
}

async function checkStaffClash(conn, staffIds, scheduleDate, startTime, endTime, excludeId, checkActive, checkOverlap = true) {
  for (const staffId of staffIds) {
    const [staffRows] = await conn.execute("SELECT user_id, name, role, status FROM users WHERE user_id = ?", [staffId]);

    if (checkActive) {
      if (staffRows.length === 0) {
        return { code: 404, msg: `Staff member with ID ${staffId} not found` };
      }
      if (staffRows[0].role !== "staff") {
        return { code: 400, msg: `User ID ${staffId} is not a staff member` };
      }
      if (staffRows[0].status !== "active") {
        return { code: 400, msg: `Staff member "${staffRows[0].name}" is inactive and cannot be assigned` };
      }
    }
    if (!checkOverlap) continue;

    const sql = excludeId
      ? `SELECT s.start_time, s.end_time FROM schedules s JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
         WHERE ss.staff_id = ? AND s.schedule_date = ? AND s.schedule_id != ? AND s.status != 'cancelled' AND s.start_time < ? AND s.end_time > ?`
      : `SELECT s.start_time, s.end_time FROM schedules s JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
         WHERE ss.staff_id = ? AND s.schedule_date = ? AND s.status != 'cancelled' AND s.start_time < ? AND s.end_time > ?`;
    const params = excludeId
      ? [staffId, scheduleDate, excludeId, endTime, startTime]
      : [staffId, scheduleDate, endTime, startTime];

    const [conflicts] = await conn.execute(sql, params);
    if (conflicts.length > 0) {
      return {
        code: 409,
        msg: `Schedule conflict: staff member "${staffRows[0].name}" is already assigned on ${scheduleDate} from ${conflicts[0].start_time} to ${conflicts[0].end_time}`,
      };
    }
  }
  return null;
}

// POST /schedule/add (Admin)
router.post("/add", checkAdmin, async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    const courseId = Number(req.body.courseId || req.body.course_id);
    const moduleId = Number(req.body.moduleId || req.body.module_id);
    const scheduleDate = req.body.scheduleDate || req.body.schedule_date;
    const startTime = fixTime(req.body.startTime || req.body.start_time);
    const endTime = fixTime(req.body.endTime || req.body.end_time);
    const sessionType = (req.body.sessionType || req.body.session_type || "").trim().toLowerCase();
    const topic = req.body.topic || null;
    const status = (req.body.status || "scheduled").trim().toLowerCase();
    const staffIds = req.body.staffIds || req.body.staff_ids;

    if (!Number.isInteger(courseId) || courseId <= 0 || !Number.isInteger(moduleId) || moduleId <= 0) {
      return res.status(400).json(error("Valid courseId and moduleId are required"));
    }
    if (!isValidDate(scheduleDate)) {
      return res.status(400).json(error("scheduleDate must be a valid date (YYYY-MM-DD)"));
    }
    if (!startTime || !endTime || endTime <= startTime) {
      return res.status(400).json(error("endTime must be later than startTime"));
    }
    if (!validSessionTypes.includes(sessionType)) {
      return res.status(400).json(error("sessionType must be theory, lab, or practical"));
    }
    if (!validStatuses.includes(status)) {
      return res.status(400).json(error("status must be scheduled, completed, missed, or cancelled"));
    }
    if (!Array.isArray(staffIds) || staffIds.length === 0) {
      return res.status(400).json(error("staffIds must be a non-empty array of valid staff IDs"));
    }

    const uniqueIds = [];
    for (const rawId of staffIds) {
      const id = Number(rawId);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json(error("All staffIds must be valid positive integers"));
      if (uniqueIds.includes(id)) return res.status(400).json(error(`Duplicate staffId ${id} is not allowed`));
      uniqueIds.push(id);
    }

    await conn.beginTransaction();
    const [courses] = await conn.execute("SELECT course_id FROM courses WHERE course_id = ?", [courseId]);
    if (courses.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Course not found"));
    }
    const [modules] = await conn.execute("SELECT module_id, course_id FROM modules WHERE module_id = ?", [moduleId]);
    if (modules.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Module not found"));
    }
    if (modules[0].course_id !== courseId) {
      await conn.rollback();
      return res.status(400).json(error("Selected module does not belong to this course"));
    }

    const problem = await checkStaffClash(conn, uniqueIds, scheduleDate, startTime, endTime, null, true);
    if (problem) {
      await conn.rollback();
      return res.status(problem.code).json(error(problem.msg));
    }

    const [result] = await conn.execute(
      `INSERT INTO schedules (course_id, module_id, weekly_schedule_id, staff_id, schedule_date, start_time, end_time, session_type, topic, status, created_by)
       VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [courseId, moduleId, uniqueIds[0], scheduleDate, startTime, endTime, sessionType, topic, status, req.user.user_id]
    );
    for (const id of uniqueIds) {
      await conn.execute("INSERT INTO schedule_staff (schedule_id, staff_id) VALUES (?, ?)", [result.insertId, id]);
    }
    await conn.commit();

    const [rows] = await db.execute(
      `SELECT s.*, c.course_name, m.module_name FROM schedules s
       JOIN courses c ON s.course_id = c.course_id JOIN modules m ON s.module_id = m.module_id
       WHERE s.schedule_id = ?`,
      [result.insertId]
    );
    await attachStaff(rows);
    res.status(201).json(success("Daily schedule created successfully", rows[0]));
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
});

// GET /schedule/all (Admin)
router.get("/all", checkAdmin, async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT s.*, c.course_name, m.module_name FROM schedules s
       JOIN courses c ON s.course_id = c.course_id JOIN modules m ON s.module_id = m.module_id
       ORDER BY s.schedule_date ASC, s.start_time ASC`
    );
    res.json(success("Schedules fetched successfully", await attachStaff(rows)));
  } catch (err) {
    next(err);
  }
});

// GET /schedule/my (Staff)
router.get("/my", checkStaff, async (req, res, next) => {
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
    next(err);
  }
});

// GET /schedule/:scheduleId (Admin, or assigned Staff)
router.get("/:scheduleId", async (req, res, next) => {
  try {
    const scheduleId = Number(req.params.scheduleId);
    if (!Number.isInteger(scheduleId) || scheduleId <= 0) {
      return res.status(400).json(error("Invalid schedule ID"));
    }

    const [rows] = await db.execute(
      `SELECT s.*, c.course_name, m.module_name FROM schedules s
       JOIN courses c ON s.course_id = c.course_id JOIN modules m ON s.module_id = m.module_id
       WHERE s.schedule_id = ?`,
      [scheduleId]
    );
    if (rows.length === 0) return res.status(404).json(error("Schedule not found"));

    await attachStaff(rows);
    if (req.user.role === "staff" && !rows[0].assigned_staff.some((s) => s.staff_id === req.user.user_id)) {
      return res.status(403).json(error("Access denied. You are not assigned to this schedule"));
    }
    res.json(success("Schedule fetched successfully", rows[0]));
  } catch (err) {
    next(err);
  }
});

// PUT /schedule/:scheduleId (Admin)
router.put("/:scheduleId", checkAdmin, async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    const scheduleId = Number(req.params.scheduleId);
    if (!Number.isInteger(scheduleId) || scheduleId <= 0) {
      return res.status(400).json(error("Invalid schedule ID"));
    }

    await conn.beginTransaction();
    const [rows] = await conn.execute("SELECT * FROM schedules WHERE schedule_id = ?", [scheduleId]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Schedule not found"));
    }
    const [[logs]] = await conn.execute("SELECT COUNT(*) AS count FROM teaching_logs WHERE schedule_id = ?", [scheduleId]);
    if (logs.count > 0) {
      await conn.rollback();
      return res.status(409).json(error("Cannot update schedule because teaching logs already exist for it"));
    }

    const old = rows[0];
    const courseId = Number(req.body.courseId || req.body.course_id || old.course_id);
    const moduleId = Number(req.body.moduleId || req.body.module_id || old.module_id);
    const scheduleDate = req.body.scheduleDate || req.body.schedule_date || old.schedule_date;
    const startTime = req.body.startTime || req.body.start_time ? fixTime(req.body.startTime || req.body.start_time) : old.start_time;
    const endTime = req.body.endTime || req.body.end_time ? fixTime(req.body.endTime || req.body.end_time) : old.end_time;
    const sessionType = (req.body.sessionType || req.body.session_type || old.session_type).toLowerCase();
    const topic = req.body.topic !== undefined ? req.body.topic : old.topic;
    const status = (req.body.status || old.status).toLowerCase();

    if (!isValidDate(scheduleDate)) {
      await conn.rollback();
      return res.status(400).json(error("Invalid scheduleDate"));
    }
    if (!startTime || !endTime || endTime <= startTime) {
      await conn.rollback();
      return res.status(400).json(error("endTime must be later than startTime"));
    }
    if (!validSessionTypes.includes(sessionType)) {
      await conn.rollback();
      return res.status(400).json(error("Invalid sessionType"));
    }
    if (!validStatuses.includes(status)) {
      await conn.rollback();
      return res.status(400).json(error("Invalid status"));
    }

    const [modules] = await conn.execute("SELECT module_id, course_id FROM modules WHERE module_id = ?", [moduleId]);
    if (modules.length === 0 || modules[0].course_id !== courseId) {
      await conn.rollback();
      return res.status(400).json(error("Course/module invalid or module does not belong to course"));
    }

    let staffIds = req.body.staffIds || req.body.staff_ids;
    const replaceStaff = staffIds !== undefined;
    if (replaceStaff) {
      if (!Array.isArray(staffIds) || staffIds.length === 0) {
        await conn.rollback();
        return res.status(400).json(error("staffIds must be a non-empty array"));
      }
      const cleanIds = [];
      for (const rawId of staffIds) {
        const id = Number(rawId);
        if (!Number.isInteger(id) || id <= 0 || cleanIds.includes(id)) {
          await conn.rollback();
          return res.status(400).json(error("staffIds must contain unique valid positive integers"));
        }
        cleanIds.push(id);
      }
      staffIds = cleanIds;
    } else {
      const [cur] = await conn.execute("SELECT staff_id FROM schedule_staff WHERE schedule_id = ?", [scheduleId]);
      staffIds = cur.map((r) => r.staff_id);
    }

    const problem = await checkStaffClash(conn, staffIds, scheduleDate, startTime, endTime, scheduleId, replaceStaff, status !== "cancelled");
    if (problem) {
      await conn.rollback();
      return res.status(problem.code).json(error(problem.msg));
    }

    await conn.execute(
      `UPDATE schedules SET course_id=?, module_id=?, staff_id=?, schedule_date=?, start_time=?, end_time=?, session_type=?, topic=?, status=? WHERE schedule_id=?`,
      [courseId, moduleId, staffIds[0] || old.staff_id, scheduleDate, startTime, endTime, sessionType, topic, status, scheduleId]
    );
    if (replaceStaff) {
      await conn.execute("DELETE FROM schedule_staff WHERE schedule_id = ?", [scheduleId]);
      for (const sId of staffIds) {
        await conn.execute("INSERT INTO schedule_staff (schedule_id, staff_id) VALUES (?, ?)", [scheduleId, sId]);
      }
    }
    await conn.commit();

    const [updated] = await db.execute(
      `SELECT s.*, c.course_name, m.module_name FROM schedules s
       JOIN courses c ON s.course_id = c.course_id JOIN modules m ON s.module_id = m.module_id
       WHERE s.schedule_id = ?`,
      [scheduleId]
    );
    await attachStaff(updated);
    res.json(success("Schedule updated successfully", updated[0]));
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
});

// DELETE /schedule/:scheduleId (Admin)
router.delete("/:scheduleId", checkAdmin, async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    const scheduleId = Number(req.params.scheduleId);
    if (!Number.isInteger(scheduleId) || scheduleId <= 0) {
      return res.status(400).json(error("Invalid schedule ID"));
    }

    await conn.beginTransaction();
    const [rows] = await conn.execute("SELECT schedule_id FROM schedules WHERE schedule_id = ?", [scheduleId]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Schedule not found"));
    }
    const [[logs]] = await conn.execute("SELECT COUNT(*) AS count FROM teaching_logs WHERE schedule_id = ?", [scheduleId]);
    if (logs.count > 0) {
      await conn.rollback();
      return res.status(409).json(error("Cannot delete schedule because teaching logs exist for it"));
    }

    await conn.execute("DELETE FROM schedule_staff WHERE schedule_id = ?", [scheduleId]);
    await conn.execute("DELETE FROM schedules WHERE schedule_id = ?", [scheduleId]);
    await conn.commit();
    res.json(success("Schedule deleted successfully", { schedule_id: scheduleId }));
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
