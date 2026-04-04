/* ============================================
   CANDIDATE MANAGEMENT ROUTES (Admin)
   ============================================ */

const express = require("express");
const router = express.Router();
const { verifyToken, isAdmin } = require("../middleware/auth");
const {
  validateCandidate,
  validateCandidateUpdate,
} = require("../middleware/validation");
const {
  addCandidate,
  updateCandidate,
  deleteCandidate,
  approveCandidate,
  rejectCandidate,
  getAllCandidatesAdmin,
} = require("../controllers/candidateManagementController");

/**
 * ALL ROUTES ARE ADMIN-ONLY
 */
router.use(verifyToken, isAdmin);

// Get all candidates with filters
router.get("/", getAllCandidatesAdmin);

// Add new candidate
router.post("/", validateCandidate, addCandidate);

// Update candidate
router.put("/:id", validateCandidateUpdate, updateCandidate);

// Delete candidate
router.delete("/:id", deleteCandidate);

// Approve candidate
router.patch("/:id/approve", approveCandidate);

// Reject candidate
router.patch("/:id/reject", rejectCandidate);

module.exports = router;
