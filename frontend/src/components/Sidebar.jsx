// src/components/Sidebar.jsx
// Role-based sidebar navigation: Admin sees all management pages; Staff sees only Staff pages.

import { NavLink } from "react-router-dom";

function Sidebar({ user }) {
  const isAdmin = user && user.role === "admin";

  const adminLinks = [
    { path: "/admin/dashboard", label: "Dashboard" },
    { path: "/staff", label: "Staff Management" },
    { path: "/courses", label: "Courses" },
    { path: "/modules", label: "Modules" },
    { path: "/schedules", label: "Daily Schedules" },
    { path: "/weekly-schedules", label: "Weekly Schedules" },
    { path: "/logs", label: "Teaching Logs" },
  ];

  const staffLinks = [
    { path: "/staff/dashboard", label: "Dashboard" },
    { path: "/courses", label: "Courses" },
    { path: "/modules", label: "Modules" },
    { path: "/schedules", label: "My Schedules" },
    { path: "/logs", label: "My Teaching Logs" },
  ];

  const links = isAdmin ? adminLinks : staffLinks;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">CM</div>
        <div className="brand-text">
          <h2>Course Manager</h2>
          <span>{isAdmin ? "Admin Panel" : "Staff Panel"}</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {links.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">Course Management System</div>
    </aside>
  );
}

export default Sidebar;
