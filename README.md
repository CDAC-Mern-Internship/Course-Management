# Course Management System

A full-stack **Course Management System** with separate **`frontend/`** (React + Vite + Axios) and **`backend/`** (Node.js + Express + MySQL + JWT + bcrypt) folders.

---

## Project Directory Structure

```text
Course-Management/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── Alert.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   └── Topbar.jsx
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── StaffDashboard.jsx
│   │   │   ├── StaffPage.jsx
│   │   │   ├── CoursesPage.jsx
│   │   │   ├── ModulesPage.jsx
│   │   │   ├── SchedulesPage.jsx
│   │   │   ├── WeeklySchedulesPage.jsx
│   │   │   └── TeachingLogsPage.jsx
│   │   ├── api.js
│   │   ├── App.css
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── middlewares/
│   │   ├── authMiddleware.js
│   │   └── roleMiddleware.js
│   ├── routers/
│   │   ├── authRoutes.js
│   │   ├── staffRoutes.js
│   │   ├── courseRoutes.js
│   │   ├── moduleRoutes.js
│   │   ├── scheduleRoutes.js
│   │   ├── weeklyScheduleRoutes.js
│   │   ├── teachingLogRoutes.js
│   │   └── dashboardRoutes.js
│   ├── utils/
│   │   ├── apiResponse.js
│   │   └── dbConnection.js
│   ├── .env
│   ├── DBQuiries.sql
│   ├── package.json
│   └── server.js
│
├── .gitignore
└── README.md
```

---

## How to Install & Run

### 1. Start the Backend (`http://localhost:4444`)

```bash
cd backend
npm install
npm start
```

Test health check: `http://localhost:4444/test`

### 2. Start the Frontend (`http://localhost:5173`)

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser and log in with your Admin or Staff account.

---

## How Axios Connects Frontend to Backend

All API requests go through `frontend/src/api.js`:

```javascript
import axios from "axios";

const API_URL = "http://localhost:4444";

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = "Bearer " + token;
  }
  return config;
});

export default api;
```

1. When a user logs in on `LoginPage.jsx`, Axios calls `POST http://localhost:4444/auth/login`.
2. The backend checks the email/password (using bcrypt) and returns `{ token, user }`.
3. The frontend stores `token` and `user` in `localStorage` and redirects to `/admin/dashboard` or `/staff/dashboard`.
4. For every protected API call (e.g. `api.get("/course/all")`), Axios automatically adds `Authorization: Bearer <token>`.
5. The backend verifies the token and role, runs the MySQL query, and returns `{ status, message, data }`.
6. Success and error messages from the backend are shown directly in the `Alert` banner on each page.

---

## Features by Role

- **Admin**: Dashboard stats, Staff CRUD + Activate/Deactivate, Course CRUD, Module CRUD, Daily Schedules (multi-staff + overlap checks), Weekly Schedules (auto-generation), Teaching Log Review (Approve / Reject with reason).
- **Staff**: Personal Dashboard stats, View Courses & Modules, View My Assigned Schedules, Submit / Update / Delete pending or rejected Teaching Logs.
