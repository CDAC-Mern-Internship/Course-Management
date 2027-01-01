// src/App.jsx
// Main application router with simple role-based page protection.

import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import LoginPage from "./pages/LoginPage";
import AdminDashboard from "./pages/AdminDashboard";
import StaffDashboard from "./pages/StaffDashboard";
import StaffPage from "./pages/StaffPage";
import CoursesPage from "./pages/CoursesPage";
import ModulesPage from "./pages/ModulesPage";
import SchedulesPage from "./pages/SchedulesPage";
import WeeklySchedulesPage from "./pages/WeeklySchedulesPage";
import TeachingLogsPage from "./pages/TeachingLogsPage";

function readSavedUser() {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function Layout({ user, title, subtitle, onLogout, children }) {
  return (
    <div className="app-layout">
      <Sidebar user={user} />
      <div className="main-area">
        <Topbar title={title} subtitle={subtitle} user={user} onLogout={onLogout} />
        <main className="content">{children}</main>
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = useState(readSavedUser);

  function handleLogin(loggedInUser) {
    setUser(loggedInUser);
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  }

  const homePath = user ? (user.role === "admin" ? "/admin/dashboard" : "/staff/dashboard") : "/login";

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to={homePath} replace /> : <LoginPage onLogin={handleLogin} />}
        />

        {/* Admin Dashboard */}
        <Route
          path="/admin/dashboard"
          element={
            user && user.role === "admin" ? (
              <Layout user={user} title="Admin Dashboard" subtitle="System overview and metrics" onLogout={handleLogout}>
                <AdminDashboard />
              </Layout>
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />

        {/* Staff Dashboard */}
        <Route
          path="/staff/dashboard"
          element={
            user && user.role === "staff" ? (
              <Layout user={user} title="Staff Dashboard" subtitle="Your schedule and teaching log summary" onLogout={handleLogout}>
                <StaffDashboard />
              </Layout>
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />

        {/* Staff Management (Admin only) */}
        <Route
          path="/staff"
          element={
            user && user.role === "admin" ? (
              <Layout user={user} title="Staff Management" subtitle="Add, view, update, activate or deactivate staff" onLogout={handleLogout}>
                <StaffPage />
              </Layout>
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />

        {/* Courses (Admin & Staff) */}
        <Route
          path="/courses"
          element={
            user ? (
              <Layout user={user} title="Course Management" subtitle={user.role === "admin" ? "Manage all courses" : "View available courses"} onLogout={handleLogout}>
                <CoursesPage user={user} />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* Modules (Admin & Staff) */}
        <Route
          path="/modules"
          element={
            user ? (
              <Layout user={user} title="Module Management" subtitle={user.role === "admin" ? "Manage course modules" : "View course modules"} onLogout={handleLogout}>
                <ModulesPage user={user} />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* Daily Schedules (Admin & Staff) */}
        <Route
          path="/schedules"
          element={
            user ? (
              <Layout
                user={user}
                title={user.role === "admin" ? "Daily Schedule Management" : "My Schedules"}
                subtitle={user.role === "admin" ? "Create and manage daily sessions" : "View your assigned sessions"}
                onLogout={handleLogout}
              >
                <SchedulesPage user={user} />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* Weekly Schedules (Admin only) */}
        <Route
          path="/weekly-schedules"
          element={
            user && user.role === "admin" ? (
              <Layout user={user} title="Weekly Schedule Management" subtitle="Auto-generate daily schedules for the week" onLogout={handleLogout}>
                <WeeklySchedulesPage />
              </Layout>
            ) : (
              <Navigate to={homePath} replace />
            )
          }
        />

        {/* Teaching Logs (Admin & Staff) */}
        <Route
          path="/logs"
          element={
            user ? (
              <Layout
                user={user}
                title={user.role === "admin" ? "Teaching Log Review" : "My Teaching Logs"}
                subtitle={user.role === "admin" ? "Approve or reject submitted teaching logs" : "Submit and manage your teaching logs"}
                onLogout={handleLogout}
              >
                <TeachingLogsPage user={user} />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route path="*" element={<Navigate to={homePath} replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
