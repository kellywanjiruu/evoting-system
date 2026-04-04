// src/routes/blockchainRoutes.js

const express = require("express");
const router = express.Router();
const { verifyToken, isAdmin } = require("../middleware/auth");
const {
  getElectionStatus,
  checkVoteStatus,
  getPositionResults,
  getBlockchainStats,
} = require("../controllers/blockchainController");

/**
 * PUBLIC ROUTES
 */

// Get election status from blockchain
router.get("/election", getElectionStatus);

// Get blockchain stats
router.get("/stats", getBlockchainStats);

/**
 * AUTHENTICATED ROUTES
 */

// Check if user has voted for position
router.get("/vote-status/:positionId", verifyToken, checkVoteStatus);

// Get results for position
router.get("/results/:positionId", verifyToken, getPositionResults);

module.exports = router;
