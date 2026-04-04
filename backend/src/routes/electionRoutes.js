// src/routes/electionRoutes.js

const express = require("express");
const router = express.Router();
const { verifyToken, isAdmin } = require("../middleware/auth");
const {
  getCurrentElection,
  openElection,
  closeElection,
  getAllElections,
  createElection,
  updateElection,
} = require("../controllers/electionController");

// Public route - get current election status
router.get("/current", getCurrentElection);

// Admin routes - require authentication
router.get("/", verifyToken, isAdmin, getAllElections);
router.post("/", verifyToken, isAdmin, createElection);
router.put("/:id", verifyToken, isAdmin, updateElection);

// Admin election control routes
router.post("/open", verifyToken, isAdmin, openElection);
router.post("/close", verifyToken, isAdmin, closeElection);

module.exports = router;
