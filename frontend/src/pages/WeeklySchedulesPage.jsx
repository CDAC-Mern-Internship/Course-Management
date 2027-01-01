// src/pages/WeeklySchedulesPage.jsx
// Admin-only Weekly Schedule builder that auto-generates daily sessions and staff assignments.

import { useEffect, useState } from "react";
import api from "../api";
import Alert from "../components/Alert";

const ALL_DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

function createEmptySession() {
  return {
    staffIds: [],
    startTime: "10:00",
    endTime: "12:00",
    sessionType: "theory",
    topic: "",
  };
}

function WeeklySchedulesPage() {
  const [weeklyList, setWeeklyList] = useState([]);
  const [courses, setCourses] = useState([]);
  const [modules, setModules] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [selectedWeekly, setSelectedWeekly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: "", message: "" });

  const [courseId, setCourseId] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [workingDays, setWorkingDays] = useState(["monday", "tuesday", "wednesday", "thursday", "friday"]);
  const [sessions, setSessions] = useState([createEmptySession()]);

  async function fetchAll() {
    try {
      const [weeklyRes, courseRes, staffRes] = await Promise.all([
        api.get("/schedule/weekly/all"),
        api.get("/course/all"),
        api.get("/staff/all"),
      ]);
      setWeeklyList(weeklyRes.data.data || []);
      setCourses(courseRes.data.data || []);
      setStaffList((staffRes.data.data || []).filter((s) => s.status === "active"));
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load weekly schedules" });
    } finally {
      setLoading(false);
    }
  }

  async function loadModules(cId) {
    if (!cId) {
      setModules([]);
      return;
    }
    try {
      const res = await api.get(`/module/course/${cId}`);
      setModules(res.data.data || []);
    } catch {
      setModules([]);
    }
  }

  useEffect(() => {
    fetchAll();
  }, []);

  function toggleDay(day) {
    const exists = workingDays.includes(day);
    setWorkingDays(exists ? workingDays.filter((d) => d !== day) : [...workingDays, day]);
  }

  function updateSession(index, field, value) {
    const updated = [...sessions];
    updated[index] = { ...updated[index], [field]: value };
    setSessions(updated);
  }

  function toggleSessionStaff(index, staffId) {
    const currentIds = sessions[index].staffIds;
    const nextIds = currentIds.includes(staffId)
      ? currentIds.filter((id) => id !== staffId)
      : [...currentIds, staffId];
    updateSession(index, "staffIds", nextIds);
  }

  function addSessionRow() {
    setSessions([...sessions, createEmptySession()]);
  }

  function removeSessionRow(index) {
    if (sessions.length === 1) return;
    setSessions(sessions.filter((_, i) => i !== index));
  }

  function resetForm() {
    setEditingId(null);
    setCourseId("");
    setModuleId("");
    setStartDate("");
    setEndDate("");
    setWorkingDays(["monday", "tuesday", "wednesday", "thursday", "friday"]);
    setSessions([createEmptySession()]);
    setModules([]);
  }

  function parseDays(raw) {
    if (Array.isArray(raw)) return raw.map((d) => String(d).toLowerCase());
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw).map((d) => String(d).toLowerCase());
      } catch {
        return [];
      }
    }
    return [];
  }

  function handleEdit(ws) {
    setEditingId(ws.weekly_schedule_id);
    const cId = String(ws.course_id);
    setCourseId(cId);
    loadModules(cId);
    setModuleId(String(ws.module_id));
    setStartDate(ws.start_date || "");
    setEndDate(ws.end_date || "");
    setWorkingDays(parseDays(ws.working_days));
    setSessions([createEmptySession()]);
    setAlert({
      type: "success",
      message: "Enter the new session templates below to regenerate this weekly schedule.",
    });
  }

  async function handleView(weeklyId) {
    try {
      const res = await api.get(`/schedule/weekly/${weeklyId}`);
      setSelectedWeekly(res.data.data);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load weekly details" });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert({ type: "", message: "" });

    const payload = {
      courseId: Number(courseId),
      moduleId: Number(moduleId),
      startDate,
      endDate,
      workingDays,
      sessions,
    };

    try {
      if (editingId) {
        const res = await api.put(`/schedule/weekly/${editingId}`, payload);
        const info = res.data.data;
        setAlert({
          type: "success",
          message: `${res.data.message} (${info.generatedDailySchedules} daily schedules, ${info.totalStaffAssignments} staff assignments)`,
        });
      } else {
        const res = await api.post("/schedule/weekly/add", payload);
        const info = res.data.data;
        setAlert({
          type: "success",
          message: `${res.data.message} (${info.generatedDailySchedules} daily schedules, ${info.totalStaffAssignments} staff assignments)`,
        });
      }
      resetForm();
      fetchAll();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to save weekly schedule" });
    }
  }

  async function handleDelete(weeklyId) {
    if (!window.confirm("Delete this weekly schedule and all its generated daily sessions?")) return;
    setAlert({ type: "", message: "" });
    try {
      const res = await api.delete(`/schedule/weekly/${weeklyId}`);
      setAlert({ type: "success", message: res.data.message });
      if (selectedWeekly?.weekly_schedule_id === weeklyId) setSelectedWeekly(null);
      fetchAll();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to delete weekly schedule" });
    }
  }

  return (
    <div>
      <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ type: "", message: "" })} />

      <div className="card">
        <div className="card-header">
          <h2>{editingId ? `Update Weekly Schedule #${editingId}` : "Create Weekly Schedule"}</h2>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label>Course</label>
              <select
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setModuleId("");
                  loadModules(e.target.value);
                }}
                required
              >
                <option value="">Select course</option>
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>{c.course_name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Module</label>
              <select value={moduleId} onChange={(e) => setModuleId(e.target.value)} required>
                <option value="">Select module</option>
                {modules.map((m) => (
                  <option key={m.module_id} value={m.module_id}>{m.module_name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </div>
            <div className="form-group">
              <label>End Date (max 7 days)</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
            </div>
            <div className="form-group full-width">
              <label>Working Days</label>
              <div className="checkbox-group">
                {ALL_DAYS.map((day) => (
                  <label key={day} className="checkbox-item" style={{ textTransform: "capitalize" }}>
                    <input
                      type="checkbox"
                      checked={workingDays.includes(day)}
                      onChange={() => toggleDay(day)}
                    />
                    <span>{day}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="card-header" style={{ marginTop: "10px" }}>
            <h3>Session Templates</h3>
            <button type="button" className="btn btn-teal btn-sm" onClick={addSessionRow}>
              + Add Session
            </button>
          </div>

          {sessions.map((session, idx) => (
            <div className="session-box" key={idx}>
              <div className="session-box-header">
                <strong>Session {idx + 1}</strong>
                {sessions.length > 1 && (
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => removeSessionRow(idx)}>
                    Remove
                  </button>
                )}
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label>Start Time</label>
                  <input type="time" value={session.startTime} onChange={(e) => updateSession(idx, "startTime", e.target.value)} required />
                </div>
                <div className="form-group">
                  <label>End Time</label>
                  <input type="time" value={session.endTime} onChange={(e) => updateSession(idx, "endTime", e.target.value)} required />
                </div>
                <div className="form-group">
                  <label>Session Type</label>
                  <select value={session.sessionType} onChange={(e) => updateSession(idx, "sessionType", e.target.value)}>
                    <option value="theory">Theory</option>
                    <option value="lab">Lab</option>
                    <option value="practical">Practical</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Topic</label>
                  <input value={session.topic} onChange={(e) => updateSession(idx, "topic", e.target.value)} placeholder="e.g. React Theory" />
                </div>
                <div className="form-group full-width">
                  <label>Assign Staff</label>
                  <div className="checkbox-group">
                    {staffList.map((staff) => (
                      <label key={staff.user_id} className="checkbox-item">
                        <input
                          type="checkbox"
                          checked={session.staffIds.includes(staff.user_id)}
                          onChange={() => toggleSessionStaff(idx, staff.user_id)}
                        />
                        <span>{staff.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}

          <div className="form-actions">
            <button className="btn btn-primary" type="submit">
              {editingId ? "Update & Regenerate" : "Create Weekly Schedule"}
            </button>
            {editingId && (
              <button className="btn btn-secondary" type="button" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {selectedWeekly && (
        <div className="card">
          <div className="card-header">
            <h3>Weekly Schedule #{selectedWeekly.weekly_schedule_id} Details</h3>
            <button className="btn btn-outline btn-sm" onClick={() => setSelectedWeekly(null)}>Close</button>
          </div>
          <div className="detail-grid">
            <div className="detail-item"><strong>Course</strong><span>{selectedWeekly.course_name}</span></div>
            <div className="detail-item"><strong>Module</strong><span>{selectedWeekly.module_name}</span></div>
            <div className="detail-item"><strong>Date Range</strong><span>{selectedWeekly.start_date} to {selectedWeekly.end_date}</span></div>
            <div className="detail-item"><strong>Working Days</strong><span style={{ textTransform: "capitalize" }}>{parseDays(selectedWeekly.working_days).join(", ")}</span></div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Type</th>
                  <th>Topic</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(selectedWeekly.daily_schedules || []).length === 0 ? (
                  <tr><td colSpan="5" className="empty-state">No generated daily sessions linked.</td></tr>
                ) : (
                  selectedWeekly.daily_schedules.map((d) => (
                    <tr key={d.schedule_id}>
                      <td>{d.schedule_date}</td>
                      <td>{(d.start_time || "").slice(0, 5)} - {(d.end_time || "").slice(0, 5)}</td>
                      <td><span className={`badge badge-${d.session_type}`}>{d.session_type}</span></td>
                      <td>{d.topic || "-"}</td>
                      <td><span className={`badge badge-${d.status}`}>{d.status}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2>All Weekly Schedules ({weeklyList.length})</h2>
        </div>

        {loading ? (
          <div className="loading">Loading weekly schedules...</div>
        ) : weeklyList.length === 0 ? (
          <div className="empty-state">No weekly schedules found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Course / Module</th>
                  <th>Date Range</th>
                  <th>Working Days</th>
                  <th>Generated Sessions</th>
                  <th>Staff Assignments</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {weeklyList.map((ws) => (
                  <tr key={ws.weekly_schedule_id}>
                    <td>{ws.weekly_schedule_id}</td>
                    <td>
                      <strong>{ws.course_name}</strong>
                      <div style={{ fontSize: "12px", color: "var(--muted)" }}>{ws.module_name}</div>
                    </td>
                    <td>{ws.start_date} to {ws.end_date}</td>
                    <td style={{ textTransform: "capitalize" }}>{parseDays(ws.working_days).join(", ")}</td>
                    <td>{ws.generated_daily_schedules}</td>
                    <td>{ws.total_staff_assignments}</td>
                    <td>
                      <div className="action-btns">
                        <button className="btn btn-outline btn-sm" onClick={() => handleView(ws.weekly_schedule_id)}>View</button>
                        <button className="btn btn-primary btn-sm" onClick={() => handleEdit(ws)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(ws.weekly_schedule_id)}>Delete</button>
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

export default WeeklySchedulesPage;
