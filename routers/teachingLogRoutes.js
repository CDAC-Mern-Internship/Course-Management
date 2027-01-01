const express = require("express");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin, checkStaff } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken);

const fixTime = (t) => (typeof t === "string" && /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/.test(t.trim()) ? (t.trim().length === 5 ? t.trim() + ":00" : t.trim()) : null);

// POST /logs/add (Staff - staff_id always comes from JWT)
router.post("/add", checkStaff, async (req, res, next) => {
  try {
    const staffId = req.user.user_id;
    const scheduleId = Number(req.body.scheduleId || req.body.schedule_id);
    const topics = (req.body.topicsCovered || req.body.topics_covered || "").trim();
    const start = fixTime(req.body.actualStartTime || req.body.actual_start_time);
    const end = fixTime(req.body.actualEndTime || req.body.actual_end_time);
    const hours = Number(req.body.hoursCompleted || req.body.hours_completed);
    const remarks = req.body.remarks !== undefined ? req.body.remarks : (req.body.remark || null);

    if (!Number.isInteger(scheduleId) || scheduleId <= 0 || !topics || !start || !end) {
      return res.status(400).json(error("scheduleId, topicsCovered, actualStartTime, and actualEndTime are required"));
    }
    if (end <= start) {
      return res.status(400).json(error("actualEndTime must be later than actualStartTime"));
    }
    if (!Number.isFinite(hours) || hours <= 0) {
      return res.status(400).json(error("hoursCompleted must be a positive number"));
    }

    const [schedules] = await db.execute("SELECT schedule_id, status FROM schedules WHERE schedule_id = ?", [scheduleId]);
    if (schedules.length === 0) return res.status(404).json(error("Schedule not found"));
    if (schedules[0].status === "cancelled") return res.status(400).json(error("Cannot submit teaching log for a cancelled schedule"));

    const [assigned] = await db.execute("SELECT schedule_staff_id FROM schedule_staff WHERE schedule_id = ? AND staff_id = ?", [scheduleId, staffId]);
    if (assigned.length === 0) return res.status(403).json(error("Access denied. You are not assigned to this schedule"));

    const [dup] = await db.execute("SELECT log_id FROM teaching_logs WHERE schedule_id = ? AND staff_id = ?", [scheduleId, staffId]);
    if (dup.length > 0) return res.status(409).json(error("You have already submitted a teaching log for this schedule"));

    const [result] = await db.execute(
      `INSERT INTO teaching_logs (schedule_id, staff_id, topics_covered, actual_start_time, actual_end_time, hours_completed, remark, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [scheduleId, staffId, topics, start, end, hours, remarks]
    );
    const [rows] = await db.execute("SELECT *, remark AS remarks FROM teaching_logs WHERE log_id = ?", [result.insertId]);
    res.status(201).json(success("Teaching log submitted successfully", rows[0]));
  } catch (err) {
    next(err);
  }
});

// GET /logs/my (Staff)
router.get("/my", checkStaff, async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT tl.*, tl.remark AS remarks, c.course_name, m.module_name, s.schedule_date
       FROM teaching_logs tl
       JOIN schedules s ON tl.schedule_id = s.schedule_id
       JOIN courses c ON s.course_id = c.course_id
       JOIN modules m ON s.module_id = m.module_id
       WHERE tl.staff_id = ? ORDER BY tl.log_id DESC`,
      [req.user.user_id]
    );
    res.json(success("Your teaching logs fetched successfully", rows));
  } catch (err) {
    next(err);
  }
});

// GET /logs/all (Admin)
router.get("/all", checkAdmin, async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT tl.*, tl.remark AS remarks, u.name AS staff_name, c.course_name, m.module_name, s.schedule_date
       FROM teaching_logs tl
       JOIN users u ON tl.staff_id = u.user_id
       JOIN schedules s ON tl.schedule_id = s.schedule_id
       JOIN courses c ON s.course_id = c.course_id
       JOIN modules m ON s.module_id = m.module_id
       ORDER BY tl.log_id DESC`
    );
    res.json(success("All teaching logs fetched successfully", rows));
  } catch (err) {
    next(err);
  }
});

// GET /logs/:logId (Admin, or owning Staff)
router.get("/:logId", async (req, res, next) => {
  try {
    const logId = Number(req.params.logId);
    if (!Number.isInteger(logId) || logId <= 0) {
      return res.status(400).json(error("Invalid log ID"));
    }
    const [rows] = await db.execute("SELECT *, remark AS remarks FROM teaching_logs WHERE log_id = ?", [logId]);
    if (rows.length === 0) return res.status(404).json(error("Teaching log not found"));
    if (req.user.role === "staff" && rows[0].staff_id !== req.user.user_id) {
      return res.status(403).json(error("Access denied. You can only view your own teaching logs"));
    }
    res.json(success("Teaching log fetched successfully", rows[0]));
  } catch (err) {
    next(err);
  }
});

// PUT /logs/:logId/review (Admin - approve or reject)
router.put("/:logId/review", checkAdmin, async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    const logId = Number(req.params.logId);
    if (!Number.isInteger(logId) || logId <= 0) {
      return res.status(400).json(error("Invalid log ID"));
    }

    const decision = (req.body.status || req.body.action || "").trim().toLowerCase();
    const reason = (req.body.rejectionReason || req.body.rejection_reason || "").trim();
    const status = decision === "approve" ? "approved" : (decision === "reject" ? "rejected" : decision);

    if (status !== "approved" && status !== "rejected") {
      return res.status(400).json(error("Status must be approved or rejected"));
    }
    if (status === "rejected" && !reason) {
      return res.status(400).json(error("rejectionReason is required when rejecting a log"));
    }

    await conn.beginTransaction();
    const [rows] = await conn.execute("SELECT schedule_id, status FROM teaching_logs WHERE log_id = ?", [logId]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Teaching log not found"));
    }
    if (rows[0].status !== "pending") {
      await conn.rollback();
      return res.status(409).json(error(`Only pending logs can be reviewed (current status: ${rows[0].status})`));
    }

    await conn.execute(
      "UPDATE teaching_logs SET status=?, reviewed_by=?, rejection_reason=?, reviewed_at=CURRENT_TIMESTAMP WHERE log_id=?",
      [status, req.user.user_id, status === "rejected" ? reason : null, logId]
    );

    let scheduleCompleted = false;
    if (status === "approved") {
      const scheduleId = rows[0].schedule_id;
      const [[assigned]] = await conn.execute("SELECT COUNT(*) AS count FROM schedule_staff WHERE schedule_id = ?", [scheduleId]);
      const [[approved]] = await conn.execute(
        "SELECT COUNT(*) AS count FROM teaching_logs WHERE schedule_id = ? AND status = 'approved'",
        [scheduleId]
      );
      if (assigned.count > 0 && approved.count >= assigned.count) {
        await conn.execute("UPDATE schedules SET status = 'completed' WHERE schedule_id = ?", [scheduleId]);
        scheduleCompleted = true;
      }
    }
    await conn.commit();

    const [updated] = await db.execute("SELECT * FROM teaching_logs WHERE log_id = ?", [logId]);
    res.json(success(
      status === "approved" ? "Teaching log approved" : "Teaching log rejected",
      { ...updated[0], schedule_marked_completed: scheduleCompleted }
    ));
  } catch (err) {
    await conn.rollback().catch(() => {});
    next(err);
  } finally {
    conn.release();
  }
});

// PUT /logs/:logId (Staff - pending or rejected only)
router.put("/:logId", checkStaff, async (req, res, next) => {
  try {
    const logId = Number(req.params.logId);
    if (!Number.isInteger(logId) || logId <= 0) {
      return res.status(400).json(error("Invalid log ID"));
    }

    const [rows] = await db.execute("SELECT * FROM teaching_logs WHERE log_id = ?", [logId]);
    if (rows.length === 0) return res.status(404).json(error("Teaching log not found"));

    const old = rows[0];
    if (old.staff_id !== req.user.user_id) {
      return res.status(403).json(error("Access denied. You can only update your own teaching logs"));
    }
    if (old.status === "approved") {
      return res.status(409).json(error("Approved teaching logs cannot be updated"));
    }

    const topics =
      req.body.topicsCovered !== undefined || req.body.topics_covered !== undefined
        ? (req.body.topicsCovered || req.body.topics_covered || "").trim()
        : old.topics_covered;
    const start = req.body.actualStartTime || req.body.actual_start_time ? fixTime(req.body.actualStartTime || req.body.actual_start_time) : old.actual_start_time;
    const end = req.body.actualEndTime || req.body.actual_end_time ? fixTime(req.body.actualEndTime || req.body.actual_end_time) : old.actual_end_time;
    const hours =
      req.body.hoursCompleted !== undefined || req.body.hours_completed !== undefined
        ? Number(req.body.hoursCompleted ?? req.body.hours_completed)
        : Number(old.hours_completed);
    const remarks = req.body.remarks !== undefined ? req.body.remarks : (req.body.remark !== undefined ? req.body.remark : old.remark);

    if (!topics) return res.status(400).json(error("topicsCovered cannot be empty"));
    if (!start || !end || end <= start) return res.status(400).json(error("actualEndTime must be later than actualStartTime"));
    if (!Number.isFinite(hours) || hours <= 0) return res.status(400).json(error("hoursCompleted must be a positive number"));

    const wasRejected = old.status === "rejected";
    await db.execute(
      `UPDATE teaching_logs SET topics_covered=?, actual_start_time=?, actual_end_time=?, hours_completed=?, remark=?,
         status='pending', rejection_reason=NULL, reviewed_by=NULL, reviewed_at=NULL WHERE log_id=?`,
      [topics, start, end, hours, remarks, logId]
    );
    const [updated] = await db.execute("SELECT *, remark AS remarks FROM teaching_logs WHERE log_id = ?", [logId]);
    res.json(success(
      wasRejected ? "Teaching log updated and resubmitted as pending" : "Teaching log updated successfully",
      updated[0]
    ));
  } catch (err) {
    next(err);
  }
});

// DELETE /logs/:logId (Staff - pending or rejected only)
router.delete("/:logId", checkStaff, async (req, res, next) => {
  try {
    const logId = Number(req.params.logId);
    if (!Number.isInteger(logId) || logId <= 0) {
      return res.status(400).json(error("Invalid log ID"));
    }

    const [rows] = await db.execute("SELECT staff_id, status FROM teaching_logs WHERE log_id = ?", [logId]);
    if (rows.length === 0) return res.status(404).json(error("Teaching log not found"));
    if (rows[0].staff_id !== req.user.user_id) {
      return res.status(403).json(error("Access denied. You can only delete your own teaching logs"));
    }
    if (rows[0].status === "approved") {
      return res.status(409).json(error("Approved teaching logs cannot be deleted"));
    }

    await db.execute("DELETE FROM teaching_logs WHERE log_id = ?", [logId]);
    res.json(success("Teaching log deleted successfully", { log_id: logId }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
