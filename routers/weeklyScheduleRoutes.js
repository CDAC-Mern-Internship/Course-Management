const express = require("express");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken, checkAdmin);

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const validSessionTypes = ["theory", "lab", "practical"];
const isValidDate = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(new Date(d + "T00:00:00Z").getTime());
const fixTime = (t) => (typeof t === "string" && /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/.test(t.trim()) ? (t.trim().length === 5 ? t.trim() + ":00" : t.trim()) : null);

function readWeeklyInput(body) {
  const courseId = Number(body.courseId || body.course_id);
  const moduleId = Number(body.moduleId || body.module_id);
  const startDate = body.startDate || body.start_date;
  const endDate = body.endDate || body.end_date;
  const rawDays = body.workingDays || body.working_days;
  const rawSessions = body.sessions;

  if (!Number.isInteger(courseId) || courseId <= 0 || !Number.isInteger(moduleId) || moduleId <= 0) {
    return { err: "Valid courseId and moduleId are required" };
  }
  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return { err: "startDate and endDate must be valid dates (YYYY-MM-DD)" };
  }
  if (startDate > endDate) {
    return { err: "startDate cannot be later than endDate" };
  }

  const start = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T00:00:00Z");
  if ((end - start) / 86400000 + 1 > 7) {
    return { err: "A weekly schedule cannot cover more than 7 consecutive calendar days" };
  }
  if (!Array.isArray(rawDays) || rawDays.length === 0) {
    return { err: "workingDays must be a non-empty array of weekday names" };
  }

  const workingDays = [];
  for (const day of rawDays) {
    const lower = String(day).trim().toLowerCase();
    if (!DAYS.includes(lower)) return { err: `Invalid working day: ${day}` };
    if (!workingDays.includes(lower)) workingDays.push(lower);
  }

  if (!Array.isArray(rawSessions) || rawSessions.length === 0) {
    return { err: "sessions must be a non-empty array" };
  }

  const sessions = [];
  for (let i = 0; i < rawSessions.length; i++) {
    const s = rawSessions[i];
    const staffIdsRaw = s.staffIds || s.staff_ids;
    const startTime = fixTime(s.startTime || s.start_time);
    const endTime = fixTime(s.endTime || s.end_time);
    const sessionType = (s.sessionType || s.session_type || "").trim().toLowerCase();

    if (!Array.isArray(staffIdsRaw) || staffIdsRaw.length === 0) {
      return { err: `Session ${i + 1}: staffIds must be a non-empty array` };
    }
    const staffIds = [];
    for (const rawId of staffIdsRaw) {
      const id = Number(rawId);
      if (!Number.isInteger(id) || id <= 0) return { err: `Session ${i + 1}: invalid staff ID` };
      if (staffIds.includes(id)) return { err: `Session ${i + 1}: duplicate staffId ${id}` };
      staffIds.push(id);
    }
    if (!startTime || !endTime || endTime <= startTime) {
      return { err: `Session ${i + 1}: endTime must be later than startTime` };
    }
    if (!validSessionTypes.includes(sessionType)) {
      return { err: `Session ${i + 1}: sessionType must be theory, lab, or practical` };
    }
    sessions.push({ staffIds, startTime, endTime, sessionType, topic: s.topic || null });
  }

  for (let i = 0; i < sessions.length; i++) {
    for (let j = i + 1; j < sessions.length; j++) {
      const a = sessions[i], b = sessions[j];
      if (a.startTime < b.endTime && a.endTime > b.startTime) {
        const shared = a.staffIds.filter((id) => b.staffIds.includes(id));
        if (shared.length > 0) {
          return { err: `Overlapping sessions found between session ${i + 1} and session ${j + 1} for staff ID: ${shared.join(", ")}`, code: 409 };
        }
      }
    }
  }

  const dates = [];
  const current = new Date(start);
  while (current <= end) {
    if (workingDays.includes(DAYS[current.getUTCDay()])) {
      dates.push(current.toISOString().slice(0, 10));
    }
    current.setUTCDate(current.getUTCDate() + 1);
  }
  if (dates.length === 0) return { err: "No dates in the selected range match the selected workingDays" };

  return { courseId, moduleId, startDate, endDate, workingDays, sessions, dates };
}

async function generateSchedules(conn, weeklyId, input, createdBy) {
  const [courses] = await conn.execute("SELECT course_id FROM courses WHERE course_id = ?", [input.courseId]);
  if (courses.length === 0) return { code: 404, msg: "Course not found" };

  const [mod] = await conn.execute("SELECT module_id, course_id FROM modules WHERE module_id = ?", [input.moduleId]);
  if (mod.length === 0) return { code: 404, msg: "Module not found" };
  if (mod[0].course_id !== input.courseId) return { code: 400, msg: "Selected module does not belong to this course" };

  let dailyCount = 0;
  let staffCount = 0;

  for (const scheduleDate of input.dates) {
    for (const s of input.sessions) {
      for (const staffId of s.staffIds) {
        const [staffRows] = await conn.execute("SELECT name, role, status FROM users WHERE user_id = ?", [staffId]);
        if (staffRows.length === 0 || staffRows[0].role !== "staff") {
          return { code: 400, msg: `Staff member ID ${staffId} not found` };
        }
        if (staffRows[0].status !== "active") {
          return { code: 400, msg: `Staff member "${staffRows[0].name}" is inactive and cannot be assigned` };
        }
        const [conflicts] = await conn.execute(
          `SELECT s.start_time, s.end_time, u.name FROM schedules s
           JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
           JOIN users u ON u.user_id = ss.staff_id
           WHERE ss.staff_id = ? AND s.schedule_date = ? AND s.status != 'cancelled'
             AND s.start_time < ? AND s.end_time > ?`,
          [staffId, scheduleDate, s.endTime, s.startTime]
        );
        if (conflicts.length > 0) {
          return {
            code: 409,
            msg: `Schedule conflict: staff member "${conflicts[0].name}" is already assigned on ${scheduleDate} from ${conflicts[0].start_time} to ${conflicts[0].end_time}`,
          };
        }
      }

      const [res] = await conn.execute(
        `INSERT INTO schedules (course_id, module_id, weekly_schedule_id, staff_id, schedule_date, start_time, end_time, session_type, topic, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)`,
        [input.courseId, input.moduleId, weeklyId, s.staffIds[0], scheduleDate, s.startTime, s.endTime, s.sessionType, s.topic, createdBy]
      );
      dailyCount++;

      for (const staffId of s.staffIds) {
        await conn.execute("INSERT INTO schedule_staff (schedule_id, staff_id) VALUES (?, ?)", [res.insertId, staffId]);
        staffCount++;
      }
    }
  }
  return { dailyCount, staffCount };
}

// POST /schedule/weekly/add
router.post("/add", async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    const input = readWeeklyInput(req.body || {});
    if (input.err) return res.status(input.code || 400).json(error(input.err));

    await conn.beginTransaction();
    const [ws] = await conn.execute(
      "INSERT INTO weekly_schedules (course_id, module_id, start_date, end_date, working_days, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      [input.courseId, input.moduleId, input.startDate, input.endDate, JSON.stringify(input.workingDays), req.user.user_id]
    );
    const out = await generateSchedules(conn, ws.insertId, input, req.user.user_id);
    if (out.msg) {
      await conn.rollback();
      return res.status(out.code).json(error(out.msg));
    }
    await conn.commit();

    res.status(201).json(success("Weekly schedule created and daily schedules generated successfully", {
      weeklyScheduleId: ws.insertId,
      courseId: input.courseId,
      moduleId: input.moduleId,
      startDate: input.startDate,
      endDate: input.endDate,
      workingDays: input.workingDays,
      generatedDailySchedules: out.dailyCount,
      totalStaffAssignments: out.staffCount,
    }));
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
});

// GET /schedule/weekly/all
router.get("/all", async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT ws.*, c.course_name, m.module_name,
         COUNT(DISTINCT s.schedule_id) AS generated_daily_schedules,
         COUNT(DISTINCT ss.schedule_staff_id) AS total_staff_assignments
       FROM weekly_schedules ws
       JOIN courses c ON ws.course_id = c.course_id
       JOIN modules m ON ws.module_id = m.module_id
       LEFT JOIN schedules s ON ws.weekly_schedule_id = s.weekly_schedule_id
       LEFT JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
       GROUP BY ws.weekly_schedule_id ORDER BY ws.weekly_schedule_id DESC`
    );
    res.json(success("Weekly schedules fetched successfully", rows));
  } catch (err) {
    next(err);
  }
});

// GET /schedule/weekly/:weeklyScheduleId
router.get("/:weeklyScheduleId", async (req, res, next) => {
  try {
    const id = Number(req.params.weeklyScheduleId);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json(error("Invalid weeklyScheduleId"));
    }

    const [rows] = await db.execute(
      `SELECT ws.*, c.course_name, m.module_name FROM weekly_schedules ws
       JOIN courses c ON ws.course_id = c.course_id JOIN modules m ON ws.module_id = m.module_id
       WHERE ws.weekly_schedule_id = ?`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json(error("Weekly schedule not found"));

    const [daily] = await db.execute(
      "SELECT * FROM schedules WHERE weekly_schedule_id = ? ORDER BY schedule_date, start_time",
      [id]
    );
    res.json(success("Weekly schedule fetched successfully", { ...rows[0], daily_schedules: daily }));
  } catch (err) {
    next(err);
  }
});

// PUT /schedule/weekly/:weeklyScheduleId
router.put("/:weeklyScheduleId", async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    const id = Number(req.params.weeklyScheduleId);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json(error("Invalid weeklyScheduleId"));
    }

    const input = readWeeklyInput(req.body || {});
    if (input.err) return res.status(input.code || 400).json(error(input.err));

    await conn.beginTransaction();
    const [exists] = await conn.execute("SELECT weekly_schedule_id FROM weekly_schedules WHERE weekly_schedule_id = ?", [id]);
    if (exists.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Weekly schedule not found"));
    }
    const [[logs]] = await conn.execute(
      "SELECT COUNT(*) AS count FROM teaching_logs tl JOIN schedules s ON tl.schedule_id = s.schedule_id WHERE s.weekly_schedule_id = ?",
      [id]
    );
    if (logs.count > 0) {
      await conn.rollback();
      return res.status(409).json(error("Cannot update weekly schedule because teaching logs exist for one or more sessions"));
    }

    await conn.execute("DELETE ss FROM schedule_staff ss JOIN schedules s ON ss.schedule_id = s.schedule_id WHERE s.weekly_schedule_id = ?", [id]);
    await conn.execute("DELETE FROM schedules WHERE weekly_schedule_id = ?", [id]);
    await conn.execute(
      "UPDATE weekly_schedules SET course_id=?, module_id=?, start_date=?, end_date=?, working_days=? WHERE weekly_schedule_id=?",
      [input.courseId, input.moduleId, input.startDate, input.endDate, JSON.stringify(input.workingDays), id]
    );
    const out = await generateSchedules(conn, id, input, req.user.user_id);
    if (out.msg) {
      await conn.rollback();
      return res.status(out.code).json(error(out.msg));
    }
    await conn.commit();

    res.json(success("Weekly schedule updated and daily schedules regenerated successfully", {
      weeklyScheduleId: id,
      generatedDailySchedules: out.dailyCount,
      totalStaffAssignments: out.staffCount,
    }));
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
});

// DELETE /schedule/weekly/:weeklyScheduleId
router.delete("/:weeklyScheduleId", async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    const id = Number(req.params.weeklyScheduleId);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json(error("Invalid weeklyScheduleId"));
    }

    await conn.beginTransaction();
    const [exists] = await conn.execute("SELECT weekly_schedule_id FROM weekly_schedules WHERE weekly_schedule_id = ?", [id]);
    if (exists.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Weekly schedule not found"));
    }
    const [[logs]] = await conn.execute(
      "SELECT COUNT(*) AS count FROM teaching_logs tl JOIN schedules s ON tl.schedule_id = s.schedule_id WHERE s.weekly_schedule_id = ?",
      [id]
    );
    if (logs.count > 0) {
      await conn.rollback();
      return res.status(409).json(error("Cannot delete weekly schedule because teaching logs exist for one or more sessions"));
    }

    const [ds] = await conn.execute("DELETE ss FROM schedule_staff ss JOIN schedules s ON ss.schedule_id = s.schedule_id WHERE s.weekly_schedule_id = ?", [id]);
    const [d] = await conn.execute("DELETE FROM schedules WHERE weekly_schedule_id = ?", [id]);
    await conn.execute("DELETE FROM weekly_schedules WHERE weekly_schedule_id = ?", [id]);
    await conn.commit();

    res.json(success("Weekly schedule deleted successfully", {
      weeklyScheduleId: id,
      deletedDailySchedules: d.affectedRows,
      deletedStaffAssignments: ds.affectedRows,
    }));
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
