// src/routes/positionRoutes.js

const express = require("express");
const router = express.Router();
const {
  getAllPositions,
  getPositionById,
} = require("../controllers/positionController");
const { verifyToken } = require("../middleware/auth");

/**
 * @route   GET /api/positions
 * @desc    Get all positions
 * @access  Private
 */
router.get("/", verifyToken, getAllPositions);

/**
 * @route   GET /api/positions/:id
 * @desc    Get position by ID
 * @access  Private
 */
router.get("/:id", verifyToken, getPositionById);

module.exports = router;
