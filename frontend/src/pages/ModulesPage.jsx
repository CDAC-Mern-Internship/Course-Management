// src/pages/ModulesPage.jsx
// Admin: add, view by course, view one, update, delete modules. Staff: view modules.

import { useEffect, useState } from "react";
import api from "../api";
import Alert from "../components/Alert";

const emptyForm = {
  courseId: "",
  moduleName: "",
  description: "",
  plannedHours: "",
  status: "upcoming",
};

function ModulesPage({ user }) {
  const isAdmin = user.role === "admin";
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [modules, setModules] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [selectedModule, setSelectedModule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: "", message: "" });

  async function loadCourses() {
    try {
      const res = await api.get("/course/all");
      const list = res.data.data || [];
      setCourses(list);
      if (list.length > 0) {
        const firstId = String(list[0].course_id);
        setSelectedCourseId(firstId);
        setForm((prev) => ({ ...prev, courseId: firstId }));
      } else {
        setLoading(false);
      }
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load courses" });
      setLoading(false);
    }
  }

  async function fetchModulesByCourse(courseId) {
    if (!courseId) return;
    setLoading(true);
    try {
      const res = await api.get(`/module/course/${courseId}`);
      setModules(res.data.data || []);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load modules" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  useEffect(() => {
    if (selectedCourseId) {
      fetchModulesByCourse(selectedCourseId);
    }
  }, [selectedCourseId]);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleEdit(mod) {
    setEditingId(mod.module_id);
    setForm({
      courseId: String(mod.course_id),
      moduleName: mod.module_name || "",
      description: mod.description || "",
      plannedHours: mod.planned_hours || "",
      status: mod.status || "upcoming",
    });
    setAlert({ type: "", message: "" });
  }

  function handleCancel() {
    setEditingId(null);
    setForm({ ...emptyForm, courseId: selectedCourseId });
  }

  async function handleView(moduleId) {
    try {
      const res = await api.get(`/module/${moduleId}`);
      setSelectedModule(res.data.data);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load module details" });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert({ type: "", message: "" });
    try {
      if (editingId) {
        const res = await api.put(`/module/${editingId}`, form);
        setAlert({ type: "success", message: res.data.message });
      } else {
        const res = await api.post("/module/add", form);
        setAlert({ type: "success", message: res.data.message });
      }
      const refreshCourseId = form.courseId;
      handleCancel();
      setSelectedCourseId(refreshCourseId);
      fetchModulesByCourse(refreshCourseId);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Operation failed" });
    }
  }

  async function handleDelete(moduleId) {
    if (!window.confirm("Are you sure you want to delete this module?")) return;
    setAlert({ type: "", message: "" });
    try {
      const res = await api.delete(`/module/${moduleId}`);
      setAlert({ type: "success", message: res.data.message });
      if (selectedModule?.module_id === moduleId) setSelectedModule(null);
      fetchModulesByCourse(selectedCourseId);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to delete module" });
    }
  }

  return (
    <div>
      <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ type: "", message: "" })} />

      {isAdmin && (
        <div className="card">
          <div className="card-header">
            <h2>{editingId ? `Update Module #${editingId}` : "Add New Module"}</h2>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label>Course</label>
                <select name="courseId" value={form.courseId} onChange={handleChange} required>
                  <option value="">Select a course</option>
                  {courses.map((c) => (
                    <option key={c.course_id} value={c.course_id}>
                      {c.course_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Module Name</label>
                <input name="moduleName" value={form.moduleName} onChange={handleChange} placeholder="e.g. React Basics" required />
              </div>
              <div className="form-group">
                <label>Planned Hours</label>
                <input name="plannedHours" type="number" step="0.5" value={form.plannedHours} onChange={handleChange} placeholder="e.g. 15" required />
              </div>
              <div className="form-group">
                <label>Status</label>
                <select name="status" value={form.status} onChange={handleChange}>
                  <option value="upcoming">Upcoming</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div className="form-group full-width">
                <label>Description</label>
                <textarea name="description" value={form.description} onChange={handleChange} placeholder="Enter module description" />
              </div>
            </div>

            <div className="form-actions">
              <button className="btn btn-primary" type="submit">
                {editingId ? "Update Module" : "Add Module"}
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

      {selectedModule && (
        <div className="card">
          <div className="card-header">
            <h3>Module Details (#{selectedModule.module_id})</h3>
            <button className="btn btn-outline btn-sm" onClick={() => setSelectedModule(null)}>Close</button>
          </div>
          <div className="detail-grid">
            <div className="detail-item"><strong>Module Name</strong><span>{selectedModule.module_name}</span></div>
            <div className="detail-item"><strong>Course</strong><span>{selectedModule.course_name}</span></div>
            <div className="detail-item"><strong>Planned Hours</strong><span>{selectedModule.planned_hours}</span></div>
            <div className="detail-item"><strong>Status</strong><span className={`badge badge-${selectedModule.status}`}>{selectedModule.status}</span></div>
          </div>
          <p style={{ color: "var(--muted)", fontSize: "14px" }}>{selectedModule.description || "No description provided."}</p>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2>Modules by Course</h2>
          <div className="filter-row">
            <div className="form-group" style={{ marginBottom: 0, minWidth: 240 }}>
              <label>Filter by Course</label>
              <select value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)}>
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {c.course_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="loading">Loading modules...</div>
        ) : modules.length === 0 ? (
          <div className="empty-state">No modules found for this course.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Module Name</th>
                  <th>Course</th>
                  <th>Planned Hours</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {modules.map((mod) => (
                  <tr key={mod.module_id}>
                    <td>{mod.module_id}</td>
                    <td><strong>{mod.module_name}</strong></td>
                    <td>{mod.course_name}</td>
                    <td>{mod.planned_hours}</td>
                    <td><span className={`badge badge-${mod.status}`}>{mod.status}</span></td>
                    <td>
                      <div className="action-btns">
                        <button className="btn btn-outline btn-sm" onClick={() => handleView(mod.module_id)}>View</button>
                        {isAdmin && (
                          <>
                            <button className="btn btn-primary btn-sm" onClick={() => handleEdit(mod)}>Edit</button>
                            <button className="btn btn-danger btn-sm" onClick={() => handleDelete(mod.module_id)}>Delete</button>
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

export default ModulesPage;
