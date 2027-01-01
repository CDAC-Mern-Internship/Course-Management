const jwt = require("jsonwebtoken");
const db = require("../utils/dbConnection");
const { error } = require("../utils/apiResponse");

async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json(error("Authentication token is required"));
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
      return res.status(401).json(error("Authentication token is required"));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        return res.status(401).json(error("Token has expired. Please login again"));
      }
      return res.status(401).json(error("Invalid authentication token"));
    }

    const [users] = await db.execute(
      "SELECT user_id, name, email, role, status FROM users WHERE user_id = ?",
      [decoded.user_id]
    );
    if (users.length === 0) {
      return res.status(401).json(error("User account not found"));
    }
    if (users[0].status !== "active") {
      return res.status(403).json(error("Your account is inactive. Please contact admin"));
    }

    req.user = users[0];
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { verifyToken };
