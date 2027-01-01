const { error } = require("../utils/apiResponse");

function checkAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json(error("Access denied. Admin only"));
  }
  next();
}

function checkStaff(req, res, next) {
  if (!req.user || req.user.role !== "staff") {
    return res.status(403).json(error("Access denied. Staff only"));
  }
  next();
}

module.exports = { checkAdmin, checkStaff };
