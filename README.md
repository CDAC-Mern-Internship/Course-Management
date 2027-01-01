# Course Management System – Backend (Simple & Beginner-Friendly)

A complete, secure, easy-to-understand Node.js + Express + MySQL backend for the **Course Management System**, designed so beginners and students can read every file and explain it easily in interviews.

Base URL: `http://localhost:4444`

---

## Project Folder Structure

```text
Course-Management/
│
├── middlewares/
│   ├── authMiddleware.js      # verifyToken (JWT + active user check)
│   └── roleMiddleware.js      # checkAdmin, checkStaff
│
├── routers/
│   ├── authRoutes.js          # POST /auth/login (Admin & Staff)
│   ├── staffRoutes.js         # Staff Management APIs (Admin)
│   ├── courseRoutes.js        # Course Management APIs
│   ├── moduleRoutes.js        # Module Management APIs
│   ├── scheduleRoutes.js      # Daily Schedule APIs
│   ├── weeklyScheduleRoutes.js# Weekly Schedule + Auto-Generation APIs (Admin)
│   ├── teachingLogRoutes.js   # Teaching Log APIs (Submit, Review, Update, Delete)
│   └── dashboardRoutes.js     # Admin & Staff Dashboard APIs
│
├── utils/
│   ├── dbConnection.js        # Single MySQL connection pool (mysql2/promise)
│   └── apiResponse.js         # Standard success/error response helpers
│
├── .env                       # Secrets & DB config (do not commit)
├── .gitignore
├── package.json
├── server.js                  # Entry point (loads routers & starts port 4444)
├── DBQuiries.sql              # Original SQL reference
└── README.md
```

---

## How a Request Flows

```text
Postman  -->  server.js  -->  middlewares/  -->  routers/*Routes.js  -->  utils/dbConnection.js (MySQL)
                                                                                      |
Postman  <------------------------------  JSON Response  <----------------------------+
```

1. **Postman** sends an HTTP request (e.g., `POST /schedule/add`) with `Authorization: Bearer <token>` and JSON body.
2. **`server.js`** parses JSON, matches the URL prefix (`/schedule`), and passes the request to `routers/scheduleRoutes.js`.
3. **`middlewares/`** runs `verifyToken` (`authMiddleware.js`) and `checkAdmin` or `checkStaff` (`roleMiddleware.js`).
4. **`routers/*.js`** validates inputs, runs parameterized SQL queries using **`utils/dbConnection.js`** (with transactions for multi-table writes), and sends back JSON:
   - Success: `{ "status": "success", "message": "...", "data": ... }`
   - Error: `{ "status": "error", "message": "..." }`

---

## Setup & Running the Backend

### 1. Install Packages
```bash
npm install
```
Uses: `express`, `mysql2`, `jsonwebtoken`, `bcrypt`, `dotenv`, `cors`.

### 2. Environment Variables (`.env`)
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=team_user
DB_PASSWORD=your_password
DB_NAME=coursemanagedb
JWT_SECRET=your_secret_key
PORT=4444
```
> `db.js` supports both `DB_NAME` and `DB_DATABASENAME`.

### 3. Start the Server
```bash
npm start
```
Test in Postman: `GET http://localhost:4444/test`

Expected response:
```json
{
  "status": "success",
  "message": "Server started successfully"
}
```

---

## All API Endpoints

### Public
- `GET /test` – Health check
- `POST /auth/login` – Login for Admin & Staff (returns JWT + user without password)

### Staff (Admin only)
- `POST /staff/add`
- `GET /staff/all`
- `GET /staff/:staffId`
- `PUT /staff/update/:staffId`
- `DELETE /staff/deactivate/:staffId`
- `PUT /staff/activate/:staffId`

### Courses
- `POST /course/add` *(Admin)*
- `GET /course/all` *(Admin, Staff)*
- `GET /course/:courseId` *(Admin, Staff)*
- `PUT /course/:courseId` *(Admin)*
- `DELETE /course/:courseId` *(Admin — blocked if dependent modules/schedules/weekly plans exist)*

### Modules
- `POST /module/add` *(Admin)*
- `GET /module/course/:courseId` *(Admin, Staff)*
- `GET /module/:moduleId` *(Admin, Staff)*
- `PUT /module/:moduleId` *(Admin)*
- `DELETE /module/:moduleId` *(Admin — blocked if dependent schedules/weekly plans exist)*

### Daily Schedules
- `POST /schedule/add` *(Admin — use `"staffIds": [2]` array)*
- `GET /schedule/all` *(Admin)*
- `GET /schedule/my` *(Staff)*
- `GET /schedule/:scheduleId` *(Admin, or assigned Staff only)*
- `PUT /schedule/:scheduleId` *(Admin — blocked if teaching logs exist)*
- `DELETE /schedule/:scheduleId` *(Admin — blocked if teaching logs exist)*

### Weekly Schedules (Admin only)
- `POST /schedule/weekly/add` *(Auto-generates daily schedules & staff assignments)*
- `GET /schedule/weekly/all`
- `GET /schedule/weekly/:weeklyScheduleId`
- `PUT /schedule/weekly/:weeklyScheduleId` *(Regenerates if no teaching logs exist)*
- `DELETE /schedule/weekly/:weeklyScheduleId` *(Blocked if teaching logs exist)*

### Teaching Logs
- `POST /logs/add` *(Staff — `staff_id` taken strictly from JWT)*
- `GET /logs/my` *(Staff)*
- `GET /logs/all` *(Admin)*
- `GET /logs/:logId` *(Admin, or owning Staff)*
- `PUT /logs/:logId` *(Staff — pending/rejected only; rejected resets to pending)*
- `DELETE /logs/:logId` *(Staff — pending/rejected only)*
- `PUT /logs/:logId/review` *(Admin — `rejectionReason` required on reject; marks schedule completed only after ALL assigned staff logs are approved)*

### Dashboards
- `GET /dashboard/admin` *(Admin)*
- `GET /dashboard/staff` *(Staff)*

---

## Quick Postman Testing Guide

1. Call `POST http://localhost:4444/auth/login` with JSON `{ "email": "...", "password": "..." }`.
2. Copy the `token` from `data.token`.
3. For every protected request, open **Authorization → Type: Bearer Token** and paste the token (or add header `Authorization: Bearer <token>`).
4. **Daily schedule example** (`POST /schedule/add`):
   ```json
   {
     "courseId": 101,
     "moduleId": 201,
     "staffIds": [2],
     "scheduleDate": "2027-01-05",
     "startTime": "09:00",
     "endTime": "11:00",
     "sessionType": "theory",
     "topic": "Introduction to Java"
   }
   ```
5. **Weekly schedule example** (`POST /schedule/weekly/add`):
   ```json
   {
     "courseId": 101,
     "moduleId": 201,
     "startDate": "2027-01-04",
     "endDate": "2027-01-09",
     "workingDays": ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"],
     "sessions": [
       { "staffIds": [2], "startTime": "10:00", "endTime": "12:00", "sessionType": "theory", "topic": "Theory" },
       { "staffIds": [3, 4, 5], "startTime": "12:00", "endTime": "14:00", "sessionType": "lab", "topic": "Lab" }
     ]
   }
   ```
6. **Teaching log review example** (`PUT /logs/:logId/review`):
   - Approve: `{ "status": "approved" }`
   - Reject: `{ "status": "rejected", "rejectionReason": "Add more details" }`

---

## Database Notes
- Tables used: `users`, `courses`, `modules`, `schedules`, `weekly_schedules`, `schedule_staff`, `teaching_logs`.
- Passwords in `users` must be **bcrypt hashes** (created automatically by `POST /staff/add`).
- The existing `teaching_logs.remark` column is returned as `remarks` in API responses.
