const express = require("express");
const bcrypt = require("bcrypt");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken, checkAdmin);

// POST /staff/add
router.post("/add", async (req, res, next) => {
  try {
    const name = req.body.name ? req.body.name.trim() : "";
    const email = req.body.email ? req.body.email.trim().toLowerCase() : "";
    const password = req.body.password || "";
    const phone = req.body.phone ? String(req.body.phone).trim() : null;
    const designation = req.body.designation ? req.body.designation.trim() : null;
    const role = (req.body.role || "staff").trim().toLowerCase();
    const status = (req.body.status || "active").trim().toLowerCase();

    if (!name || !email || !password) {
      return res.status(400).json(error("Name, email, and password are required"));
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json(error("Invalid email format"));
    }
    if (password.length < 6) {
      return res.status(400).json(error("Password must be at least 6 characters long"));
    }
    if (role !== "admin" && role !== "staff") {
      return res.status(400).json(error("Role must be admin or staff"));
    }
    if (status !== "active" && status !== "inactive") {
      return res.status(400).json(error("Status must be active or inactive"));
    }

    const [exists] = await db.execute("SELECT user_id FROM users WHERE LOWER(email) = ?", [email]);
    if (exists.length > 0) {
      return res.status(409).json(error("Email is already registered"));
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.execute(
      "INSERT INTO users (name, email, password, phone, designation, role, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [name, email, hashedPassword, phone, designation, role, status]
    );

    res.status(201).json(success("Staff added successfully", {
      user_id: result.insertId, name, email, phone, designation, role, status,
    }));
  } catch (err) {
    next(err);
  }
});

// GET /staff/all
router.get("/all", async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      "SELECT user_id, name, email, phone, designation, role, status FROM users WHERE role = 'staff' ORDER BY user_id ASC"
    );
    res.json(success("Staff fetched successfully", rows));
  } catch (err) {
    next(err);
  }
});

// GET /staff/:staffId
router.get("/:staffId", async (req, res, next) => {
  try {
    const staffId = Number(req.params.staffId);
    if (!Number.isInteger(staffId) || staffId <= 0) {
      return res.status(400).json(error("Invalid staff ID"));
    }

    const [rows] = await db.execute(
      "SELECT user_id, name, email, phone, designation, role, status FROM users WHERE user_id = ? AND role = 'staff'",
      [staffId]
    );
    if (rows.length === 0) {
      return res.status(404).json(error("Staff member not found"));
    }
    res.json(success("Staff details fetched successfully", rows[0]));
  } catch (err) {
    next(err);
  }
});

// PUT /staff/update/:staffId
router.put("/update/:staffId", async (req, res, next) => {
  try {
    const staffId = Number(req.params.staffId);
    if (!Number.isInteger(staffId) || staffId <= 0) {
      return res.status(400).json(error("Invalid staff ID"));
    }

    const [rows] = await db.execute("SELECT * FROM users WHERE user_id = ? AND role = 'staff'", [staffId]);
    if (rows.length === 0) {
      return res.status(404).json(error("Staff member not found"));
    }

    const old = rows[0];
    const name = req.body.name !== undefined ? req.body.name.trim() : old.name;
    const email = req.body.email !== undefined ? req.body.email.trim().toLowerCase() : old.email;
    const phone = req.body.phone !== undefined ? (req.body.phone ? String(req.body.phone).trim() : null) : old.phone;
    const designation = req.body.designation !== undefined ? req.body.designation : old.designation;
    const role = req.body.role !== undefined ? req.body.role.trim().toLowerCase() : old.role;
    const status = req.body.status !== undefined ? req.body.status.trim().toLowerCase() : old.status;

    if (!name) return res.status(400).json(error("Name cannot be empty"));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json(error("Invalid email format"));
    if (role !== "admin" && role !== "staff") return res.status(400).json(error("Role must be admin or staff"));
    if (status !== "active" && status !== "inactive") return res.status(400).json(error("Status must be active or inactive"));

    const [dup] = await db.execute("SELECT user_id FROM users WHERE LOWER(email) = ? AND user_id != ?", [email, staffId]);
    if (dup.length > 0) {
      return res.status(409).json(error("Another user already has this email"));
    }

    let password = old.password;
    if (req.body.password) {
      if (req.body.password.length < 6) {
        return res.status(400).json(error("Password must be at least 6 characters long"));
      }
      password = await bcrypt.hash(req.body.password, 10);
    }

    await db.execute(
      "UPDATE users SET name=?, email=?, password=?, phone=?, designation=?, role=?, status=? WHERE user_id=?",
      [name, email, password, phone, designation, role, status, staffId]
    );
    res.json(success("Staff updated successfully", {
      user_id: staffId, name, email, phone, designation, role, status,
    }));
  } catch (err) {
    next(err);
  }
});

// DELETE /staff/deactivate/:staffId
router.delete("/deactivate/:staffId", async (req, res, next) => {
  try {
    const staffId = Number(req.params.staffId);
    if (!Number.isInteger(staffId) || staffId <= 0) {
      return res.status(400).json(error("Invalid staff ID"));
    }
    const [result] = await db.execute(
      "UPDATE users SET status = 'inactive' WHERE user_id = ? AND role = 'staff'",
      [staffId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json(error("Staff member not found"));
    }
    res.json(success("Staff deactivated successfully", { user_id: staffId, status: "inactive" }));
  } catch (err) {
    next(err);
  }
});

// PUT /staff/activate/:staffId
router.put("/activate/:staffId", async (req, res, next) => {
  try {
    const staffId = Number(req.params.staffId);
    if (!Number.isInteger(staffId) || staffId <= 0) {
      return res.status(400).json(error("Invalid staff ID"));
    }
    const [result] = await db.execute(
      "UPDATE users SET status = 'active' WHERE user_id = ? AND role = 'staff'",
      [staffId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json(error("Staff member not found"));
    }
    res.json(success("Staff activated successfully", { user_id: staffId, status: "active" }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
