// src/routes/teamRoutes.js

const express = require("express");
const router = express.Router();
const { verifyToken, isAdmin } = require("../middleware/auth");
const {
  getAllTeams,
  getTeamById,
  createTeam,
  updateTeam,
  deleteTeam,
} = require("../controllers/teamController");

// Public routes
router.get("/", getAllTeams);
router.get("/:id", getTeamById);

// Admin routes
router.post("/", verifyToken, isAdmin, createTeam);
router.put("/:id", verifyToken, isAdmin, updateTeam);
router.delete("/:id", verifyToken, isAdmin, deleteTeam);

module.exports = router;
