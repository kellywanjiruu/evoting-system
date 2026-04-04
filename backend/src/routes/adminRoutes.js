// src/routes/adminRoutes.js

const express = require("express");
const router = express.Router();
const {
  getDashboardAnalytics,
  getElectionResults,
  getResultsByPosition,
} = require("../controllers/adminController");
const { verifyToken, isAdmin } = require("../middleware/auth");

/**
 * @route   GET /api/admin/analytics
 * @desc    Get dashboard analytics
 * @access  Private (Admin only)
 */
router.get("/analytics", verifyToken, isAdmin, getDashboardAnalytics);

/**
 * @route   GET /api/admin/results
 * @desc    Get results for all positions
 * @access  Private (Admin only)
 */
router.get("/results", verifyToken, isAdmin, getElectionResults);

/**
 * @route   GET /api/admin/results/:positionId
 * @desc    Get results for specific position
 * @access  Private (Admin only)
 */
router.get("/results/:positionId", verifyToken, isAdmin, getResultsByPosition);

module.exports = router;
