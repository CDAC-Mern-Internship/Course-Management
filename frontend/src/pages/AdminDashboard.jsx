// src/pages/AdminDashboard.jsx
// Displays system-wide metrics from GET /dashboard/admin.

import { useEffect, useState } from "react";
import api from "../api";
import Alert from "../components/Alert";

function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const res = await api.get("/dashboard/admin");
        setStats(res.data.data);
      } catch (err) {
        setErrorMsg(err.response?.data?.message || "Failed to load admin dashboard");
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  if (loading) return <div className="loading">Loading dashboard...</div>;

  return (
    <div>
      <Alert type="error" message={errorMsg} onClose={() => setErrorMsg("")} />

      {stats && (
        <>
          <div className="stats-grid">
            <div className="stat-card navy">
              <div className="stat-label">Total Active Staff</div>
              <div className="stat-value">{stats.totalActiveStaff}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Total Courses</div>
              <div className="stat-value">{stats.totalCourses}</div>
            </div>
            <div className="stat-card teal">
              <div className="stat-label">Ongoing Courses</div>
              <div className="stat-value">{stats.ongoingCourses}</div>
            </div>
            <div className="stat-card warning">
              <div className="stat-label">Upcoming Courses</div>
              <div className="stat-value">{stats.upcomingCourses}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Total Schedules</div>
              <div className="stat-value">{stats.totalSchedules}</div>
            </div>
            <div className="stat-card success">
              <div className="stat-label">Completed Schedules</div>
              <div className="stat-value">{stats.completedSchedules}</div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2>Teaching Logs Summary</h2>
            </div>
            <div className="stats-grid" style={{ marginBottom: 0 }}>
              <div className="stat-card navy">
                <div className="stat-label">Total Teaching Logs</div>
                <div className="stat-value">{stats.totalTeachingLogs}</div>
              </div>
              <div className="stat-card warning">
                <div className="stat-label">Pending Logs</div>
                <div className="stat-value">{stats.pendingTeachingLogs}</div>
              </div>
              <div className="stat-card success">
                <div className="stat-label">Approved Logs</div>
                <div className="stat-value">{stats.approvedTeachingLogs}</div>
              </div>
              <div className="stat-card danger">
                <div className="stat-label">Rejected Logs</div>
                <div className="stat-value">{stats.rejectedTeachingLogs}</div>
              </div>
              <div className="stat-card teal">
                <div className="stat-label">Approved Teaching Hours</div>
                <div className="stat-value">{stats.totalApprovedTeachingHours}</div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default AdminDashboard;
