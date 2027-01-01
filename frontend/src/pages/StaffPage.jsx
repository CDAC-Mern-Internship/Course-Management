// src/pages/StaffPage.jsx
// Admin Staff Management: add, view all, view one, update, activate, deactivate.

import { useEffect, useState } from "react";
import api from "../api";
import Alert from "../components/Alert";

const emptyForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
  designation: "",
  status: "active",
};

function StaffPage() {
  const [staffList, setStaffList] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: "", message: "" });

  async function fetchStaff() {
    try {
      const res = await api.get("/staff/all");
      setStaffList(res.data.data || []);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to load staff" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchStaff();
  }, []);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleEdit(staff) {
    setEditingId(staff.user_id);
    setForm({
      name: staff.name || "",
      email: staff.email || "",
      password: "",
      phone: staff.phone || "",
      designation: staff.designation || "",
      status: staff.status || "active",
    });
    setAlert({ type: "", message: "" });
  }

  function handleCancel() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleView(staffId) {
    try {
      const res = await api.get(`/staff/${staffId}`);
      setSelectedStaff(res.data.data);
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Failed to fetch staff details" });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert({ type: "", message: "" });

    try {
      if (editingId) {
        const payload = {
          name: form.name,
          email: form.email,
          phone: form.phone,
          designation: form.designation,
          status: form.status,
        };
        if (form.password) payload.password = form.password;

        const res = await api.put(`/staff/update/${editingId}`, payload);
        setAlert({ type: "success", message: res.data.message });
      } else {
        const res = await api.post("/staff/add", { ...form, role: "staff" });
        setAlert({ type: "success", message: res.data.message });
      }
      handleCancel();
      fetchStaff();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Operation failed" });
    }
  }

  async function handleToggleStatus(staff) {
    setAlert({ type: "", message: "" });
    try {
      if (staff.status === "active") {
        const res = await api.delete(`/staff/deactivate/${staff.user_id}`);
        setAlert({ type: "success", message: res.data.message });
      } else {
        const res = await api.put(`/staff/activate/${staff.user_id}`);
        setAlert({ type: "success", message: res.data.message });
      }
      fetchStaff();
    } catch (err) {
      setAlert({ type: "error", message: err.response?.data?.message || "Status change failed" });
    }
  }

  return (
    <div>
      <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ type: "", message: "" })} />

      <div className="card">
        <div className="card-header">
          <h2>{editingId ? `Update Staff #${editingId}` : "Add New Staff"}</h2>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label>Full Name</label>
              <input name="name" value={form.name} onChange={handleChange} placeholder="Enter name" required />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} placeholder="Enter email" required />
            </div>
            <div className="form-group">
              <label>{editingId ? "New Password (optional)" : "Password"}</label>
              <input
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                placeholder={editingId ? "Leave blank to keep current" : "Min 6 characters"}
                required={!editingId}
              />
            </div>
            <div className="form-group">
              <label>Phone</label>
              <input name="phone" value={form.phone} onChange={handleChange} placeholder="Enter phone number" />
            </div>
            <div className="form-group">
              <label>Designation</label>
              <input name="designation" value={form.designation} onChange={handleChange} placeholder="e.g. Professor" />
            </div>
            <div className="form-group">
              <label>Status</label>
              <select name="status" value={form.status} onChange={handleChange}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="form-actions">
            <button className="btn btn-primary" type="submit">
              {editingId ? "Update Staff" : "Add Staff"}
            </button>
            {editingId && (
              <button className="btn btn-secondary" type="button" onClick={handleCancel}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {selectedStaff && (
        <div className="card">
          <div className="card-header">
            <h3>Staff Details (#{selectedStaff.user_id})</h3>
            <button className="btn btn-outline btn-sm" onClick={() => setSelectedStaff(null)}>
              Close
            </button>
          </div>
          <div className="detail-grid">
            <div className="detail-item"><strong>Name</strong><span>{selectedStaff.name}</span></div>
            <div className="detail-item"><strong>Email</strong><span>{selectedStaff.email}</span></div>
            <div className="detail-item"><strong>Phone</strong><span>{selectedStaff.phone || "-"}</span></div>
            <div className="detail-item"><strong>Designation</strong><span>{selectedStaff.designation || "-"}</span></div>
            <div className="detail-item"><strong>Role</strong><span>{selectedStaff.role}</span></div>
            <div className="detail-item"><strong>Status</strong><span className={`badge badge-${selectedStaff.status}`}>{selectedStaff.status}</span></div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2>All Staff ({staffList.length})</h2>
        </div>

        {loading ? (
          <div className="loading">Loading staff...</div>
        ) : staffList.length === 0 ? (
          <div className="empty-state">No staff records found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Designation</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {staffList.map((staff) => (
                  <tr key={staff.user_id}>
                    <td>{staff.user_id}</td>
                    <td>{staff.name}</td>
                    <td>{staff.email}</td>
                    <td>{staff.phone || "-"}</td>
                    <td>{staff.designation || "-"}</td>
                    <td><span className={`badge badge-${staff.status}`}>{staff.status}</span></td>
                    <td>
                      <div className="action-btns">
                        <button className="btn btn-outline btn-sm" onClick={() => handleView(staff.user_id)}>View</button>
                        <button className="btn btn-primary btn-sm" onClick={() => handleEdit(staff)}>Edit</button>
                        <button
                          className={`btn btn-sm ${staff.status === "active" ? "btn-danger" : "btn-success"}`}
                          onClick={() => handleToggleStatus(staff)}
                        >
                          {staff.status === "active" ? "Deactivate" : "Activate"}
                        </button>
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

export default StaffPage;
