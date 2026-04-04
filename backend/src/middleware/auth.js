// src/middleware/auth.js

const jwt = require("jsonwebtoken");
require("dotenv").config();

/**
 * Middleware to verify JWT token from request headers
 * Protects routes from unauthorized access
 */
const verifyToken = (req, res, next) => {
  // Get token from Authorization header
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1]; // Format: "Bearer TOKEN"

  // Check if token exists
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access denied. No token provided.",
    });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach user info to request object
    req.user = decoded;

    // Continue to next middleware/controller
    next();
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }
};

/**
 * Middleware to check if user is admin
 * Must be used after verifyToken middleware
 */
const isAdmin = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Access denied. Admin privileges required.",
    });
  }
  next();
};

/**
 * Middleware to check if user is voter
 * Must be used after verifyToken middleware
 */
const isVoter = (req, res, next) => {
  if (req.user.role !== "voter") {
    return res.status(403).json({
      success: false,
      message: "Access denied. Voter privileges required.",
    });
  }
  next();
};

module.exports = {
  verifyToken,
  isAdmin,
  isVoter,
};
