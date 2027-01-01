// src/pages/CoursesPage.jsx
// Admin: add, view, update, delete courses. Staff: view courses.

import { useEffect, useState } from "react";
import api from "../api";
import Alert from "../components/Alert";

const emptyForm = {
  courseName: "",
  description: "",
  startDate: "",
  endDate: "",
  totalPlannedHours: "",
  status: "upcoming",
};

function CoursesPage({ user }) {
  const isAdmin = user.role === "admin";
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: "", message: "" });

  async function fetchCourses() {
    try {
      const res = await api.get("/course/all");
      setCourses(res.data.data || []);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load courses" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchCourses();
  }, []);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleEdit(course) {
    setEditingId(course.course_id);
    setForm({
      courseName: course.course_name || "",
      description: course.description || "",
      startDate: course.start_date || "",
      endDate: course.end_date || "",
      totalPlannedHours: course.total_planned_hours || "",
      status: course.status || "upcoming",
    });
    setAlert({ type: "", message: "" });
  }

  function handleCancel() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleView(courseId) {
    try {
      const res = await api.get(`/course/${courseId}`);
      setSelectedCourse(res.data.data);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load course details" });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert({ type: "", message: "" });

    try {
      if (editingId) {
        const res = await api.put(`/course/${editingId}`, form);
        setAlert({ type: "success", message: res.data.message });
      } else {
        const res = await api.post("/course/add", form);
        setAlert({ type: "success", message: res.data.message });
      }
      handleCancel();
      fetchCourses();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Operation failed" });
    }
  }

  async function handleDelete(courseId) {
    if (!window.confirm("Are you sure you want to delete this course?")) return;
    setAlert({ type: "", message: "" });
    try {
      const res = await api.delete(`/course/${courseId}`);
      setAlert({ type: "success", message: res.data.message });
      if (selectedCourse?.course_id === courseId) setSelectedCourse(null);
      fetchCourses();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to delete course" });
    }
  }

  return (
    <div>
      <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ type: "", message: "" })} />

      {isAdmin && (
        <div className="card">
          <div className="card-header">
            <h2>{editingId ? `Update Course #${editingId}` : "Add New Course"}</h2>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label>Course Name</label>
                <input name="courseName" value={form.courseName} onChange={handleChange} placeholder="e.g. Java Full Stack" required />
              </div>
              <div className="form-group">
                <label>Start Date</label>
                <input name="startDate" type="date" value={form.startDate} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>End Date</label>
                <input name="endDate" type="date" value={form.endDate} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Planned Hours</label>
                <input name="totalPlannedHours" type="number" step="0.5" value={form.totalPlannedHours} onChange={handleChange} placeholder="e.g. 60" required />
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
                <textarea name="description" value={form.description} onChange={handleChange} placeholder="Enter course description" />
              </div>
            </div>

            <div className="form-actions">
              <button className="btn btn-primary" type="submit">
                {editingId ? "Update Course" : "Add Course"}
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

      {selectedCourse && (
        <div className="card">
          <div className="card-header">
            <h3>Course Details (#{selectedCourse.course_id})</h3>
            <button className="btn btn-outline btn-sm" onClick={() => setSelectedCourse(null)}>Close</button>
          </div>
          <div className="detail-grid">
            <div className="detail-item"><strong>Course Name</strong><span>{selectedCourse.course_name}</span></div>
            <div className="detail-item"><strong>Start Date</strong><span>{selectedCourse.start_date}</span></div>
            <div className="detail-item"><strong>End Date</strong><span>{selectedCourse.end_date}</span></div>
            <div className="detail-item"><strong>Planned Hours</strong><span>{selectedCourse.total_planned_hours}</span></div>
            <div className="detail-item"><strong>Status</strong><span className={`badge badge-${selectedCourse.status}`}>{selectedCourse.status}</span></div>
          </div>
          <p style={{ color: "var(--muted)", fontSize: "14px" }}>{selectedCourse.description || "No description provided."}</p>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2>All Courses ({courses.length})</h2>
        </div>

        {loading ? (
          <div className="loading">Loading courses...</div>
        ) : courses.length === 0 ? (
          <div className="empty-state">No courses found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Course Name</th>
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th>Hours</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((course) => (
                  <tr key={course.course_id}>
                    <td>{course.course_id}</td>
                    <td><strong>{course.course_name}</strong></td>
                    <td>{course.start_date}</td>
                    <td>{course.end_date}</td>
                    <td>{course.total_planned_hours}</td>
                    <td><span className={`badge badge-${course.status}`}>{course.status}</span></td>
                    <td>
                      <div className="action-btns">
                        <button className="btn btn-outline btn-sm" onClick={() => handleView(course.course_id)}>View</button>
                        {isAdmin && (
                          <>
                            <button className="btn btn-primary btn-sm" onClick={() => handleEdit(course)}>Edit</button>
                            <button className="btn btn-danger btn-sm" onClick={() => handleDelete(course.course_id)}>Delete</button>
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

export default CoursesPage;
