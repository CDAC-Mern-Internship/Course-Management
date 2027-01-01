// src/pages/LoginPage.jsx
// Login page connected to POST /auth/login using Axios.

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import Alert from "../components/Alert";

function LoginPage({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState({ type: "", message: "" });
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert({ type: "", message: "" });
    setLoading(true);

    try {
      const response = await api.post("/auth/login", { email, password });
      const { token, user } = response.data.data;

      // Save token and user in localStorage
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));

      onLogin(user);

      // Redirect based on role
      if (user.role === "admin") {
        navigate("/admin/dashboard");
      } else {
        navigate("/staff/dashboard");
      }
    } catch (err) {
      const message = err.response?.data?.message || "Unable to connect to server";
      setAlert({ type: "error", message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-badge">CM</div>
          <h1>Course Management System</h1>
          <p>
            Manage courses, modules, daily &amp; weekly schedules, faculty assignments,
            and teaching logs in one simple workspace.
          </p>
          <ul className="login-features">
            <li>• Role-based Admin &amp; Staff Dashboards</li>
            <li>• Automatic Weekly Schedule Generation</li>
            <li>• Teaching Log Submission &amp; Approval</li>
          </ul>
        </div>

        <div className="login-form-area">
          <h2>Welcome Back</h2>
          <p className="login-subtitle">Sign in with your Admin or Staff account</p>

          <Alert
            type={alert.type}
            message={alert.message}
            onClose={() => setAlert({ type: "", message: "" })}
          />

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Login"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
