// src/routes/activationRoutes.js

const express = require("express");
const router = express.Router();
const {
  checkAdmissionNumber,
  activateAccount,
} = require("../controllers/activationController");

/**
 * PUBLIC ROUTES (No authentication needed)
 */

// Check if admission number exists (for activation page)
router.post("/check", checkAdmissionNumber);

// Activate account (set password)
router.post("/activate", activateAccount);

module.exports = router;
