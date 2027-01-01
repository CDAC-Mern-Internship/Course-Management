// src/pages/SchedulesPage.jsx
// Admin: create, view all, update, delete daily schedules & assign multiple staff.
// Staff: view only their own assigned schedules.

import { useEffect, useState } from "react";
import api from "../api";
import Alert from "../components/Alert";

const emptyForm = {
  courseId: "",
  moduleId: "",
  scheduleDate: "",
  startTime: "09:00",
  endTime: "11:00",
  sessionType: "theory",
  topic: "",
  status: "scheduled",
  staffIds: [],
};

function SchedulesPage({ user }) {
  const isAdmin = user.role === "admin";
  const [schedules, setSchedules] = useState([]);
  const [courses, setCourses] = useState([]);
  const [modules, setModules] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: "", message: "" });

  async function fetchSchedules() {
    try {
      const endpoint = isAdmin ? "/schedule/all" : "/schedule/my";
      const res = await api.get(endpoint);
      setSchedules(res.data.data || []);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load schedules" });
    } finally {
      setLoading(false);
    }
  }

  async function loadDropdowns() {
    if (!isAdmin) return;
    try {
      const [courseRes, staffRes] = await Promise.all([api.get("/course/all"), api.get("/staff/all")]);
      setCourses(courseRes.data.data || []);
      setStaffList((staffRes.data.data || []).filter((s) => s.status === "active"));
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load form options" });
    }
  }

  async function loadModules(courseId) {
    if (!courseId) {
      setModules([]);
      return;
    }
    try {
      const res = await api.get(`/module/course/${courseId}`);
      setModules(res.data.data || []);
    } catch {
      setModules([]);
    }
  }

  useEffect(() => {
    fetchSchedules();
    loadDropdowns();
  }, []);

  function handleChange(e) {
    const { name, value } = e.target;
    if (name === "courseId") {
      setForm({ ...form, courseId: value, moduleId: "" });
      loadModules(value);
    } else {
      setForm({ ...form, [name]: value });
    }
  }

  function handleStaffToggle(staffId) {
    const exists = form.staffIds.includes(staffId);
    const updated = exists
      ? form.staffIds.filter((id) => id !== staffId)
      : [...form.staffIds, staffId];
    setForm({ ...form, staffIds: updated });
  }

  function handleEdit(schedule) {
    setEditingId(schedule.schedule_id);
    const courseId = String(schedule.course_id);
    loadModules(courseId);
    setForm({
      courseId,
      moduleId: String(schedule.module_id),
      scheduleDate: schedule.schedule_date || "",
      startTime: (schedule.start_time || "").slice(0, 5),
      endTime: (schedule.end_time || "").slice(0, 5),
      sessionType: schedule.session_type || "theory",
      topic: schedule.topic || "",
      status: schedule.status || "scheduled",
      staffIds: (schedule.assigned_staff || []).map((s) => s.staff_id),
    });
    setAlert({ type: "", message: "" });
  }

  function handleCancel() {
    setEditingId(null);
    setForm(emptyForm);
    setModules([]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert({ type: "", message: "" });

    try {
      const payload = {
        courseId: Number(form.courseId),
        moduleId: Number(form.moduleId),
        scheduleDate: form.scheduleDate,
        startTime: form.startTime,
        endTime: form.endTime,
        sessionType: form.sessionType,
        topic: form.topic,
        status: form.status,
        staffIds: form.staffIds,
      };

      if (editingId) {
        const res = await api.put(`/schedule/${editingId}`, payload);
        setAlert({ type: "success", message: res.data.message });
      } else {
        const res = await api.post("/schedule/add", payload);
        setAlert({ type: "success", message: res.data.message });
      }
      handleCancel();
      fetchSchedules();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Operation failed" });
    }
  }

  async function handleDelete(scheduleId) {
    if (!window.confirm("Are you sure you want to delete this schedule?")) return;
    setAlert({ type: "", message: "" });
    try {
      const res = await api.delete(`/schedule/${scheduleId}`);
      setAlert({ type: "success", message: res.data.message });
      fetchSchedules();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to delete schedule" });
    }
  }

  return (
    <div>
      <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ type: "", message: "" })} />

      {isAdmin && (
        <div className="card">
          <div className="card-header">
            <h2>{editingId ? `Update Schedule #${editingId}` : "Create Daily Schedule"}</h2>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label>Course</label>
                <select name="courseId" value={form.courseId} onChange={handleChange} required>
                  <option value="">Select course</option>
                  {courses.map((c) => (
                    <option key={c.course_id} value={c.course_id}>
                      {c.course_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Module</label>
                <select name="moduleId" value={form.moduleId} onChange={handleChange} required>
                  <option value="">Select module</option>
                  {modules.map((m) => (
                    <option key={m.module_id} value={m.module_id}>
                      {m.module_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Date</label>
                <input name="scheduleDate" type="date" value={form.scheduleDate} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Start Time</label>
                <input name="startTime" type="time" value={form.startTime} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>End Time</label>
                <input name="endTime" type="time" value={form.endTime} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Session Type</label>
                <select name="sessionType" value={form.sessionType} onChange={handleChange}>
                  <option value="theory">Theory</option>
                  <option value="lab">Lab</option>
                  <option value="practical">Practical</option>
                </select>
              </div>
              <div className="form-group">
                <label>Status</label>
                <select name="status" value={form.status} onChange={handleChange}>
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="missed">Missed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div className="form-group">
                <label>Topic</label>
                <input name="topic" value={form.topic} onChange={handleChange} placeholder="Enter session topic" />
              </div>
              <div className="form-group full-width">
                <label>Assign Active Staff (select one or more)</label>
                <div className="checkbox-group">
                  {staffList.map((staff) => (
                    <label key={staff.user_id} className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={form.staffIds.includes(staff.user_id)}
                        onChange={() => handleStaffToggle(staff.user_id)}
                      />
                      <span>{staff.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="form-actions">
              <button className="btn btn-primary" type="submit">
                {editingId ? "Update Schedule" : "Create Schedule"}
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

      <div className="card">
        <div className="card-header">
          <h2>{isAdmin ? `All Daily Schedules (${schedules.length})` : `My Assigned Schedules (${schedules.length})`}</h2>
        </div>

        {loading ? (
          <div className="loading">Loading schedules...</div>
        ) : schedules.length === 0 ? (
          <div className="empty-state">No schedules found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Course / Module</th>
                  <th>Type</th>
                  <th>Topic</th>
                  <th>Assigned Staff</th>
                  <th>Status</th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {schedules.map((s) => (
                  <tr key={s.schedule_id}>
                    <td>{s.schedule_id}</td>
                    <td>{s.schedule_date}</td>
                    <td>{(s.start_time || "").slice(0, 5)} - {(s.end_time || "").slice(0, 5)}</td>
                    <td>
                      <strong>{s.course_name}</strong>
                      <div style={{ fontSize: "12px", color: "var(--muted)" }}>{s.module_name}</div>
                    </td>
                    <td><span className={`badge badge-${s.session_type}`}>{s.session_type}</span></td>
                    <td>{s.topic || "-"}</td>
                    <td>
                      {(s.assigned_staff || []).map((st) => st.name).join(", ") || "-"}
                    </td>
                    <td><span className={`badge badge-${s.status}`}>{s.status}</span></td>
                    {isAdmin && (
                      <td>
                        <div className="action-btns">
                          <button className="btn btn-primary btn-sm" onClick={() => handleEdit(s)}>Edit</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDelete(s.schedule_id)}>Delete</button>
                        </div>
                      </td>
                    )}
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

export default SchedulesPage;
