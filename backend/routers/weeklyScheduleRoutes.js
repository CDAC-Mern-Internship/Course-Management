const express = require("express");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken, checkAdmin);

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const fixTime = (t) => (t && t.length === 5 ? t + ":00" : t);

// Read and validate weekly plan, then build matching dates
function getWeeklyData(body) {
  const courseId = Number(body.courseId || body.course_id);
  const moduleId = Number(body.moduleId || body.module_id);
  const startDate = body.startDate || body.start_date;
  const endDate = body.endDate || body.end_date;
  const rawDays = body.workingDays || body.working_days || [];
  const sessions = body.sessions || [];

  if (!courseId || !moduleId || !startDate || !endDate || rawDays.length === 0 || sessions.length === 0) {
    return { err: "Valid courseId and moduleId are required" };
  }
  if (startDate > endDate) return { err: "startDate cannot be later than endDate" };

  const start = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T00:00:00Z");
  if ((end - start) / 86400000 + 1 > 7) {
    return { err: "A weekly schedule cannot cover more than 7 consecutive calendar days" };
  }

  const workingDays = rawDays.map((d) => String(d).toLowerCase());
  for (const d of workingDays) {
    if (!DAYS.includes(d)) return { err: `Invalid working day: ${d}` };
  }

  // Check overlapping sessions inside this weekly plan
  for (let i = 0; i < sessions.length; i++) {
    for (let j = i + 1; j < sessions.length; j++) {
      const aStart = fixTime(sessions[i].startTime || sessions[i].start_time);
      const aEnd = fixTime(sessions[i].endTime || sessions[i].end_time);
      const bStart = fixTime(sessions[j].startTime || sessions[j].start_time);
      const bEnd = fixTime(sessions[j].endTime || sessions[j].end_time);
      const aStaff = sessions[i].staffIds || sessions[i].staff_ids || [];
      const bStaff = sessions[j].staffIds || sessions[j].staff_ids || [];
      const shared = aStaff.filter((id) => bStaff.includes(id));

      if (aStart < bEnd && aEnd > bStart && shared.length > 0) {
        return { code: 409, err: `Overlapping sessions found between session ${i + 1} and session ${j + 1} for staff ID: ${shared.join(", ")}` };
      }
    }
  }

  // Loop day by day and collect matching working dates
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

// Create daily sessions and assign staff in schedule_staff
async function generateSessions(conn, weeklyId, data, createdBy) {
  const [mod] = await conn.execute("SELECT course_id FROM modules WHERE module_id = ?", [data.moduleId]);
  if (mod.length === 0) return { code: 404, msg: "Module not found" };
  if (mod[0].course_id !== data.courseId) return { code: 400, msg: "Selected module does not belong to this course" };

  let dailyCount = 0;
  let staffCount = 0;

  for (const date of data.dates) {
    for (const s of data.sessions) {
      const startTime = fixTime(s.startTime || s.start_time);
      const endTime = fixTime(s.endTime || s.end_time);
      const staffIds = s.staffIds || s.staff_ids || [];
      const type = (s.sessionType || s.session_type || "theory").toLowerCase();

      if (!startTime || !endTime || endTime <= startTime) {
        return { code: 400, msg: "endTime must be later than startTime" };
      }

      // Check each staff member is active and free
      for (const staffId of staffIds) {
        const [u] = await conn.execute("SELECT name, role, status FROM users WHERE user_id = ?", [staffId]);
        if (u.length === 0 || u[0].role !== "staff") return { code: 400, msg: `Staff member ID ${staffId} not found` };
        if (u[0].status !== "active") return { code: 400, msg: `Staff member "${u[0].name}" is inactive and cannot be assigned` };

        const [clash] = await conn.execute(
          `SELECT s.start_time, s.end_time FROM schedules s JOIN schedule_staff ss ON s.schedule_id = ss.schedule_id
           WHERE ss.staff_id = ? AND s.schedule_date = ? AND s.status != 'cancelled'
             AND s.start_time < ? AND s.end_time > ?`,
          [staffId, date, endTime, startTime]
        );
        if (clash.length > 0) {
          return {
            code: 409,
            msg: `Schedule conflict: staff member "${u[0].name}" is already assigned on ${date} from ${clash[0].start_time} to ${clash[0].end_time}`,
          };
        }
      }

      const [res] = await conn.execute(
        `INSERT INTO schedules (course_id, module_id, weekly_schedule_id, staff_id, schedule_date, start_time, end_time, session_type, topic, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)`,
        [data.courseId, data.moduleId, weeklyId, staffIds[0], date, startTime, endTime, type, s.topic || null, createdBy]
      );
      dailyCount++;

      for (const staffId of staffIds) {
        await conn.execute("INSERT INTO schedule_staff (schedule_id, staff_id) VALUES (?, ?)", [res.insertId, staffId]);
        staffCount++;
      }
    }
  }
  return { dailyCount, staffCount };
}

// POST /schedule/weekly/add
router.post("/add", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const data = getWeeklyData(req.body);
    if (data.err) return res.status(data.code || 400).json(error(data.err));

    await conn.beginTransaction();
    const [ws] = await conn.execute(
      "INSERT INTO weekly_schedules (course_id, module_id, start_date, end_date, working_days, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      [data.courseId, data.moduleId, data.startDate, data.endDate, JSON.stringify(data.workingDays), req.user.user_id]
    );
    const out = await generateSessions(conn, ws.insertId, data, req.user.user_id);
    if (out.msg) {
      await conn.rollback();
      return res.status(out.code).json(error(out.msg));
    }
    await conn.commit();

    res.status(201).json(success("Weekly schedule created and daily schedules generated successfully", {
      weeklyScheduleId: ws.insertId,
      courseId: data.courseId,
      moduleId: data.moduleId,
      startDate: data.startDate,
      endDate: data.endDate,
      workingDays: data.workingDays,
      generatedDailySchedules: out.dailyCount,
      totalStaffAssignments: out.staffCount,
    }));
  } catch (err) {
    await conn.rollback();
    res.status(500).json(error("Internal server error"));
  } finally {
    conn.release();
  }
});

// GET /schedule/weekly/all
router.get("/all", async (req, res) => {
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
    res.status(500).json(error("Internal server error"));
  }
});

// GET /schedule/weekly/:weeklyScheduleId
router.get("/:weeklyScheduleId", async (req, res) => {
  try {
    const id = req.params.weeklyScheduleId;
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
    res.status(500).json(error("Internal server error"));
  }
});

// PUT /schedule/weekly/:weeklyScheduleId
router.put("/:weeklyScheduleId", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const id = Number(req.params.weeklyScheduleId);
    const data = getWeeklyData(req.body);
    if (data.err) return res.status(data.code || 400).json(error(data.err));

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
      [data.courseId, data.moduleId, data.startDate, data.endDate, JSON.stringify(data.workingDays), id]
    );
    const out = await generateSessions(conn, id, data, req.user.user_id);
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
    await conn.rollback();
    res.status(500).json(error("Internal server error"));
  } finally {
    conn.release();
  }
});

// DELETE /schedule/weekly/:weeklyScheduleId
router.delete("/:weeklyScheduleId", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const id = Number(req.params.weeklyScheduleId);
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
    await conn.rollback();
    res.status(500).json(error("Internal server error"));
  } finally {
    conn.release();
  }
});

module.exports = router;
