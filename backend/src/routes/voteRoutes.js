/* ============================================
   VOTE ROUTES
   ============================================ */

const express = require("express");
const router = express.Router();
const { verifyToken, isVoter } = require("../middleware/auth");
const { validateVote } = require("../middleware/validation");
const {
  castVote,
  recordBlockchainVote,
  getVoterHistory,
  hasVotedForPosition,
} = require("../controllers/voteController");

/**
 * ALL ROUTES REQUIRE AUTHENTICATION
 */
router.use(verifyToken);

/**
 * POST /api/votes/record
 * Record a vote in the DB after successful MetaMask blockchain tx (voter only)
 */
router.post("/record", isVoter, recordBlockchainVote);

/**
 * GET /api/votes/my-votes
 * Get voter's voting history (voter only)
 */
router.get("/my-votes", isVoter, getVoterHistory);

/**
 * GET /api/votes/check/:positionId
 * Check if voter has voted for a specific position (voter only)
 */
router.get("/check/:positionId", isVoter, hasVotedForPosition);

module.exports = router;
