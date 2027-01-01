const express = require("express");
const bcrypt = require("bcrypt");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");
const { verifyToken } = require("../middlewares/authMiddleware");
const { checkAdmin } = require("../middlewares/roleMiddleware");

const router = express.Router();
router.use(verifyToken, checkAdmin);

// POST /staff/add
router.post("/add", async (req, res) => {
  try {
    const name = (req.body.name || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";
    const phone = req.body.phone || null;
    const designation = req.body.designation || null;
    const role = (req.body.role || "staff").toLowerCase();
    const status = (req.body.status || "active").toLowerCase();

    if (!name || !email || !password) {
      return res.status(400).json(error("Name, email, and password are required"));
    }
    if (!email.includes("@")) {
      return res.status(400).json(error("Invalid email format"));
    }
    if (password.length < 6) {
      return res.status(400).json(error("Password must be at least 6 characters long"));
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
    res.status(500).json(error("Internal server error"));
  }
});

// GET /staff/all
router.get("/all", async (req, res) => {
  try {
    const [rows] = await db.execute(
      "SELECT user_id, name, email, phone, designation, role, status FROM users WHERE role = 'staff' ORDER BY user_id ASC"
    );
    res.json(success("Staff fetched successfully", rows));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// GET /staff/:staffId
router.get("/:staffId", async (req, res) => {
  try {
    const [rows] = await db.execute(
      "SELECT user_id, name, email, phone, designation, role, status FROM users WHERE user_id = ? AND role = 'staff'",
      [req.params.staffId]
    );
    if (rows.length === 0) return res.status(404).json(error("Staff member not found"));
    res.json(success("Staff details fetched successfully", rows[0]));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// PUT /staff/update/:staffId
router.put("/update/:staffId", async (req, res) => {
  try {
    const staffId = req.params.staffId;
    const [rows] = await db.execute("SELECT * FROM users WHERE user_id = ? AND role = 'staff'", [staffId]);
    if (rows.length === 0) return res.status(404).json(error("Staff member not found"));

    const old = rows[0];
    const name = req.body.name || old.name;
    const email = (req.body.email || old.email).trim().toLowerCase();
    const phone = req.body.phone !== undefined ? req.body.phone : old.phone;
    const designation = req.body.designation !== undefined ? req.body.designation : old.designation;
    const role = req.body.role || old.role;
    const status = req.body.status || old.status;
    const password = req.body.password ? await bcrypt.hash(req.body.password, 10) : old.password;

    const [dup] = await db.execute("SELECT user_id FROM users WHERE LOWER(email) = ? AND user_id != ?", [email, staffId]);
    if (dup.length > 0) return res.status(409).json(error("Another user already has this email"));

    await db.execute(
      "UPDATE users SET name=?, email=?, password=?, phone=?, designation=?, role=?, status=? WHERE user_id=?",
      [name, email, password, phone, designation, role, status, staffId]
    );
    res.json(success("Staff updated successfully", {
      user_id: Number(staffId), name, email, phone, designation, role, status,
    }));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// DELETE /staff/deactivate/:staffId
router.delete("/deactivate/:staffId", async (req, res) => {
  try {
    const staffId = Number(req.params.staffId);
    const [result] = await db.execute("UPDATE users SET status = 'inactive' WHERE user_id = ? AND role = 'staff'", [staffId]);
    if (result.affectedRows === 0) return res.status(404).json(error("Staff member not found"));
    res.json(success("Staff deactivated successfully", { user_id: staffId, status: "inactive" }));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

// PUT /staff/activate/:staffId
router.put("/activate/:staffId", async (req, res) => {
  try {
    const staffId = Number(req.params.staffId);
    const [result] = await db.execute("UPDATE users SET status = 'active' WHERE user_id = ? AND role = 'staff'", [staffId]);
    if (result.affectedRows === 0) return res.status(404).json(error("Staff member not found"));
    res.json(success("Staff activated successfully", { user_id: staffId, status: "active" }));
  } catch (err) {
    res.status(500).json(error("Internal server error"));
  }
});

module.exports = router;
