// src/pages/StaffDashboard.jsx
// Displays personal metrics for the logged-in staff member from GET /dashboard/staff.

import { useEffect, useState } from "react";
import api from "../api";
import Alert from "../components/Alert";

function StaffDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const res = await api.get("/dashboard/staff");
        setStats(res.data.data);
      } catch (err) {
        setErrorMsg(err.response?.data?.message || "Failed to load staff dashboard");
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
              <div className="stat-label">My Total Schedules</div>
              <div className="stat-value">{stats.totalAssignedSchedules}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Upcoming Schedules</div>
              <div className="stat-value">{stats.upcomingSchedules}</div>
            </div>
            <div className="stat-card success">
              <div className="stat-label">Completed Schedules</div>
              <div className="stat-value">{stats.completedSchedules}</div>
            </div>
            <div className="stat-card danger">
              <div className="stat-label">Missed Schedules</div>
              <div className="stat-value">{stats.missedSchedules}</div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2>My Teaching Logs</h2>
            </div>
            <div className="stats-grid" style={{ marginBottom: 0 }}>
              <div className="stat-card navy">
                <div className="stat-label">Total Logs</div>
                <div className="stat-value">{stats.totalTeachingLogs}</div>
              </div>
              <div className="stat-card warning">
                <div className="stat-label">Pending Logs</div>
                <div className="stat-value">{stats.pendingLogs}</div>
              </div>
              <div className="stat-card success">
                <div className="stat-label">Approved Logs</div>
                <div className="stat-value">{stats.approvedLogs}</div>
              </div>
              <div className="stat-card danger">
                <div className="stat-label">Rejected Logs</div>
                <div className="stat-value">{stats.rejectedLogs}</div>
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

export default StaffDashboard;
