// src/routes/userRoutes.js

const express = require("express");
const router = express.Router();
const {
  getCurrentUser,
  checkUserExists,
} = require("../controllers/userController");
const { verifyToken, isAdmin } = require("../middleware/auth");

/**
 * @route   GET /api/users/me
 * @desc    Get current user info
 * @access  Private (requires JWT)
 */
router.get("/me", verifyToken, getCurrentUser);

/**
 * @route   GET /api/users/check
 * @desc    Check if user exists by admission number
 * @access  Private (Admin only)
 */
router.get("/check", verifyToken, isAdmin, checkUserExists);

module.exports = router;
