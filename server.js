require("dotenv").config();
const express = require("express");
const cors = require("cors");
const db = require("./utils/dbConnection");
const { success, error } = require("./utils/apiResponse");

const app = express();
app.use(cors());
app.use(express.json());

// Public health check
app.get("/test", (req, res) => {
  res.json(success("Server started successfully"));
});

// Mount routers (/schedule/weekly must come before /schedule)
app.use("/auth", require("./routers/authRoutes"));
app.use("/staff", require("./routers/staffRoutes"));
app.use("/course", require("./routers/courseRoutes"));
app.use("/module", require("./routers/moduleRoutes"));
app.use("/schedule/weekly", require("./routers/weeklyScheduleRoutes"));
app.use("/schedule", require("./routers/scheduleRoutes"));
app.use("/logs", require("./routers/teachingLogRoutes"));
app.use("/dashboard", require("./routers/dashboardRoutes"));

// 404 handler
app.use((req, res) => {
  res.status(404).json(error("Route not found"));
});

// Error handler
app.use((err, req, res, next) => {
  console.error("Error:", err.code || err.message);

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json(error("Invalid JSON format"));
  }
  if (err.code === "ER_DUP_ENTRY") {
    return res.status(409).json(error("Duplicate record already exists"));
  }
  if (err.code === "ER_ROW_IS_REFERENCED_2") {
    return res.status(409).json(error("Cannot delete because related records exist"));
  }
  res.status(500).json(error("Internal server error"));
});

const PORT = Number(process.env.PORT) || 4444;
app.listen(PORT, async () => {
  try {
    await db.query("SELECT 1");
    console.log("MySQL database connected successfully");
  } catch (err) {
    console.error("Database connection failed:", err.code || err.message);
  }
  console.log(`Server started on http://localhost:${PORT}`);
});
