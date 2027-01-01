const express = require("express");
const db = require("../utils/dbConnection");
const { success } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin, checkStaff } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken);

// GET /dashboard/admin
router.get("/admin", checkAdmin, async (req, res, next) => {
  try {
    const [[staff]] = await db.execute("SELECT COUNT(*) AS count FROM users WHERE role='staff' AND status='active'");
    const [[courses]] = await db.execute(
      `SELECT COUNT(*) AS total,
         SUM(status='ongoing') AS ongoing,
         SUM(status='upcoming') AS upcoming
       FROM courses`
    );
    const [[schedules]] = await db.execute(
      "SELECT COUNT(*) AS total, SUM(status='completed') AS completed FROM schedules"
    );
    const [[logs]] = await db.execute(
      `SELECT COUNT(*) AS total,
         SUM(status='pending') AS pending,
         SUM(status='approved') AS approved,
         SUM(status='rejected') AS rejected,
         COALESCE(SUM(CASE WHEN status='approved' THEN hours_completed ELSE 0 END), 0) AS hours
       FROM teaching_logs`
    );

    res.json(success("Admin dashboard fetched successfully", {
      totalActiveStaff: Number(staff.count),
      totalCourses: Number(courses.total),
      ongoingCourses: Number(courses.ongoing || 0),
      upcomingCourses: Number(courses.upcoming || 0),
      totalSchedules: Number(schedules.total),
      completedSchedules: Number(schedules.completed || 0),
      totalTeachingLogs: Number(logs.total),
      pendingTeachingLogs: Number(logs.pending || 0),
      approvedTeachingLogs: Number(logs.approved || 0),
      rejectedTeachingLogs: Number(logs.rejected || 0),
      totalApprovedTeachingHours: Number(logs.hours || 0),
    }));
  } catch (err) {
    next(err);
  }
});

// GET /dashboard/staff
router.get("/staff", checkStaff, async (req, res, next) => {
  try {
    const staffId = req.user.user_id;
    const [[schedules]] = await db.execute(
      `SELECT COUNT(*) AS total,
         SUM(s.status='scheduled') AS upcoming,
         SUM(s.status='completed') AS completed,
         SUM(s.status='missed') AS missed
       FROM schedule_staff ss JOIN schedules s ON ss.schedule_id = s.schedule_id
       WHERE ss.staff_id = ?`,
      [staffId]
    );
    const [[logs]] = await db.execute(
      `SELECT COUNT(*) AS total,
         SUM(status='pending') AS pending,
         SUM(status='approved') AS approved,
         SUM(status='rejected') AS rejected,
         COALESCE(SUM(CASE WHEN status='approved' THEN hours_completed ELSE 0 END), 0) AS hours
       FROM teaching_logs WHERE staff_id = ?`,
      [staffId]
    );

    res.json(success("Staff dashboard fetched successfully", {
      totalAssignedSchedules: Number(schedules.total),
      upcomingSchedules: Number(schedules.upcoming || 0),
      completedSchedules: Number(schedules.completed || 0),
      missedSchedules: Number(schedules.missed || 0),
      totalTeachingLogs: Number(logs.total),
      pendingLogs: Number(logs.pending || 0),
      approvedLogs: Number(logs.approved || 0),
      rejectedLogs: Number(logs.rejected || 0),
      totalApprovedTeachingHours: Number(logs.hours || 0),
    }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
