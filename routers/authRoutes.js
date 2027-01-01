const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../utils/dbConnection");
const { success, error } = require("../utils/apiResponse");

const router = express.Router();

// POST /auth/login (Admin and Staff)
router.post("/login", async (req, res, next) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    if (!email || !password) {
      return res.status(400).json(error("Email and password are required"));
    }

    const [users] = await db.execute(
      "SELECT user_id, name, email, password, phone, designation, role, status FROM users WHERE LOWER(email) = ?",
      [email]
    );
    if (users.length === 0) {
      return res.status(401).json(error("Invalid email or password"));
    }

    const user = users[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json(error("Invalid email or password"));
    }

    if (user.status !== "active") {
      return res.status(403).json(error("Your account is inactive. Please contact admin"));
    }

    const token = jwt.sign(
      { user_id: user.user_id, name: user.name, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "24h" }
    );

    delete user.password; // never send password in response
    res.json(success("Login successful", { token, user }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
