// src/pages/TeachingLogsPage.jsx
// Staff: submit, view own, update & delete pending/rejected logs.
// Admin: view all logs, approve or reject with a mandatory rejection reason.

import { useEffect, useState } from "react";
import api from "../api";
import Alert from "../components/Alert";

const emptyForm = {
  scheduleId: "",
  topicsCovered: "",
  actualStartTime: "09:00",
  actualEndTime: "11:00",
  hoursCompleted: "2",
  remarks: "",
};

function TeachingLogsPage({ user }) {
  const isAdmin = user.role === "admin";
  const [logs, setLogs] = useState([]);
  const [mySchedules, setMySchedules] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: "", message: "" });

  async function fetchLogs() {
    try {
      const endpoint = isAdmin ? "/logs/all" : "/logs/my";
      const res = await api.get(endpoint);
      setLogs(res.data.data || []);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load teaching logs" });
    } finally {
      setLoading(false);
    }
  }

  async function fetchMySchedules() {
    if (isAdmin) return;
    try {
      const res = await api.get("/schedule/my");
      setMySchedules(res.data.data || []);
    } catch {
      setMySchedules([]);
    }
  }

  useEffect(() => {
    fetchLogs();
    fetchMySchedules();
  }, []);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleEdit(log) {
    setEditingId(log.log_id);
    setForm({
      scheduleId: String(log.schedule_id),
      topicsCovered: log.topics_covered || "",
      actualStartTime: (log.actual_start_time || "").slice(0, 5),
      actualEndTime: (log.actual_end_time || "").slice(0, 5),
      hoursCompleted: String(log.hours_completed || ""),
      remarks: log.remarks || "",
    });
    setAlert({ type: "", message: "" });
  }

  function handleCancel() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert({ type: "", message: "" });

    try {
      if (editingId) {
        const res = await api.put(`/logs/${editingId}`, {
          topicsCovered: form.topicsCovered,
          actualStartTime: form.actualStartTime,
          actualEndTime: form.actualEndTime,
          hoursCompleted: Number(form.hoursCompleted),
          remarks: form.remarks,
        });
        setAlert({ type: "success", message: res.data.message });
      } else {
        const res = await api.post("/logs/add", {
          scheduleId: Number(form.scheduleId),
          topicsCovered: form.topicsCovered,
          actualStartTime: form.actualStartTime,
          actualEndTime: form.actualEndTime,
          hoursCompleted: Number(form.hoursCompleted),
          remarks: form.remarks,
        });
        setAlert({ type: "success", message: res.data.message });
      }
      handleCancel();
      fetchLogs();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to save teaching log" });
    }
  }

  async function handleDelete(logId) {
    if (!window.confirm("Are you sure you want to delete this teaching log?")) return;
    setAlert({ type: "", message: "" });
    try {
      const res = await api.delete(`/logs/${logId}`);
      setAlert({ type: "success", message: res.data.message });
      fetchLogs();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to delete log" });
    }
  }

  async function handleApprove(logId) {
    setAlert({ type: "", message: "" });
    try {
      const res = await api.put(`/logs/${logId}/review`, { status: "approved" });
      const completedNote = res.data.data?.schedule_marked_completed
        ? " — All staff logs approved, schedule marked completed!"
        : "";
      setAlert({ type: "success", message: res.data.message + completedNote });
      fetchLogs();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to approve log" });
    }
  }

  async function handleRejectSubmit(e) {
    e.preventDefault();
    setAlert({ type: "", message: "" });
    try {
      const res = await api.put(`/logs/${rejectingId}/review`, {
        status: "rejected",
        rejectionReason,
      });
      setAlert({ type: "success", message: res.data.message });
      setRejectingId(null);
      setRejectionReason("");
      fetchLogs();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to reject log" });
    }
  }

  return (
    <div>
      <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ type: "", message: "" })} />

      {!isAdmin && (
        <div className="card">
          <div className="card-header">
            <h2>{editingId ? `Update Teaching Log #${editingId}` : "Submit Teaching Log"}</h2>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              {!editingId && (
                <div className="form-group">
                  <label>Assigned Schedule</label>
                  <select name="scheduleId" value={form.scheduleId} onChange={handleChange} required>
                    <option value="">Select schedule</option>
                    {mySchedules
                      .filter((s) => s.status !== "cancelled")
                      .map((s) => (
                        <option key={s.schedule_id} value={s.schedule_id}>
                          #{s.schedule_id} — {s.schedule_date} ({s.course_name}: {s.topic || s.module_name})
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <div className="form-group">
                <label>Actual Start Time</label>
                <input name="actualStartTime" type="time" value={form.actualStartTime} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Actual End Time</label>
                <input name="actualEndTime" type="time" value={form.actualEndTime} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Hours Completed</label>
                <input name="hoursCompleted" type="number" step="0.25" value={form.hoursCompleted} onChange={handleChange} required />
              </div>
              <div className="form-group full-width">
                <label>Topics Covered</label>
                <textarea name="topicsCovered" value={form.topicsCovered} onChange={handleChange} placeholder="Describe the topics covered" required />
              </div>
              <div className="form-group full-width">
                <label>Remarks (optional)</label>
                <input name="remarks" value={form.remarks} onChange={handleChange} placeholder="Any extra remarks" />
              </div>
            </div>

            <div className="form-actions">
              <button className="btn btn-primary" type="submit">
                {editingId ? "Update & Resubmit" : "Submit Log"}
              </button>
              {editingId && (
                <button className="btn btn-secondary" type="button" onClick={handleCancel}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {isAdmin && rejectingId && (
        <div className="card">
          <div className="card-header">
            <h3>Reject Teaching Log #{rejectingId}</h3>
          </div>
          <form onSubmit={handleRejectSubmit}>
            <div className="form-group">
              <label>Rejection Reason</label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain why this teaching log is being rejected"
                required
              />
            </div>
            <div className="form-actions">
              <button className="btn btn-danger" type="submit">Confirm Reject</button>
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => {
                  setRejectingId(null);
                  setRejectionReason("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2>{isAdmin ? `All Teaching Logs (${logs.length})` : `My Teaching Logs (${logs.length})`}</h2>
        </div>

        {loading ? (
          <div className="loading">Loading teaching logs...</div>
        ) : logs.length === 0 ? (
          <div className="empty-state">No teaching logs found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  {isAdmin && <th>Staff</th>}
                  <th>Course / Module</th>
                  <th>Date</th>
                  <th>Topics Covered</th>
                  <th>Hours</th>
                  <th>Status</th>
                  <th>Rejection Reason</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.log_id}>
                    <td>{log.log_id}</td>
                    {isAdmin && <td><strong>{log.staff_name}</strong></td>}
                    <td>
                      <strong>{log.course_name}</strong>
                      <div style={{ fontSize: "12px", color: "var(--muted)" }}>{log.module_name}</div>
                    </td>
                    <td>{log.schedule_date}</td>
                    <td>
                      <div>{log.topics_covered}</div>
                      {log.remarks && (
                        <div style={{ fontSize: "12px", color: "var(--muted)" }}>Remark: {log.remarks}</div>
                      )}
                    </td>
                    <td>{log.hours_completed}</td>
                    <td><span className={`badge badge-${log.status}`}>{log.status}</span></td>
                    <td>{log.rejection_reason || "-"}</td>
                    <td>
                      <div className="action-btns">
                        {isAdmin && log.status === "pending" && (
                          <>
                            <button className="btn btn-success btn-sm" onClick={() => handleApprove(log.log_id)}>Approve</button>
                            <button className="btn btn-danger btn-sm" onClick={() => setRejectingId(log.log_id)}>Reject</button>
                          </>
                        )}
                        {!isAdmin && log.status !== "approved" && (
                          <>
                            <button className="btn btn-primary btn-sm" onClick={() => handleEdit(log)}>Edit</button>
                            <button className="btn btn-danger btn-sm" onClick={() => handleDelete(log.log_id)}>Delete</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default TeachingLogsPage;
