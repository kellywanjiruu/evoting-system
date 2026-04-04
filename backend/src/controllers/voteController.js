// src/controllers/voteController.js

const { query } = require("../config/database");
const crypto = require("crypto");

const generateVoteHash = (userId, candidateId, positionId) => {
  const data = `${userId}-${candidateId}-${positionId}-${Date.now()}`;
  return crypto.createHash("sha256").update(data).digest("hex");
};

// Helper to resolve position UUID from either a UUID string or numeric blockchain ID
const getPositionUUID = async (positionId) => {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (uuidRegex.test(positionId)) {
    const result = await query("SELECT id FROM positions WHERE id = $1", [
      positionId,
    ]);
    if (result.rows.length > 0) return positionId;
    return null;
  }

  // It's a numeric blockchain ID — look up by blockchain_position_id or by order
  // First try the hardcoded map (positions are fixed in this system)
  const positionMap = {
    1: "a1111111-1111-1111-1111-111111111111",
    2: "a2222222-2222-2222-2222-222222222222",
    3: "a3333333-3333-3333-3333-333333333333",
    4: "a4444444-4444-4444-4444-444444444444",
    5: "a5555555-5555-5555-5555-555555555555",
    6: "a6666666-6666-6666-6666-666666666666",
    7: "a7777777-7777-7777-7777-777777777777",
  };

  const uuid = positionMap[positionId];
  if (uuid) {
    const result = await query("SELECT id FROM positions WHERE id = $1", [uuid]);
    if (result.rows.length > 0) return uuid;
  }

  return null;
};

/**
 * POST /api/votes/record
 * Called by frontend after a successful MetaMask blockchain transaction.
 * Records the vote in the DB so voter progress & admin results work.
 */
const recordBlockchainVote = async (req, res, next) => {
  try {
    const { candidate_id, position_id, tx_hash } = req.body;
    const voter_id = req.user.id;

    if (!candidate_id || !position_id) {
      return res.status(400).json({
        success: false,
        message: "candidate_id and position_id are required",
      });
    }

    // Check election is open
    const electionResult = await query(
      "SELECT is_active, start_date, end_date FROM elections ORDER BY created_at DESC LIMIT 1"
    );
    if (electionResult.rows.length > 0) {
      const election = electionResult.rows[0];
      const now = new Date();
      const isOpen =
        election.is_active &&
        election.start_date &&
        election.end_date &&
        now >= new Date(election.start_date) &&
        now <= new Date(election.end_date);

      if (!isOpen) {
        return res.status(403).json({
          success: false,
          message: "Election is currently closed. Votes cannot be recorded.",
        });
      }
    }

    // Resolve position UUID
    const positionUUID = await getPositionUUID(position_id);
    if (!positionUUID) {
      return res.status(404).json({
        success: false,
        message: "Position not found",
      });
    }

    // Resolve candidate UUID from blockchain_id if numeric, else use as UUID
    let candidateUUID = candidate_id;
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(candidate_id)) {
      // It's a blockchain_id (integer)
      const candResult = await query(
        "SELECT id FROM candidates WHERE blockchain_id = $1 AND position_id = $2",
        [candidate_id, positionUUID]
      );
      if (candResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Candidate not found",
        });
      }
      candidateUUID = candResult.rows[0].id;
    }

    // Check if already voted for this position (idempotency)
    const existingVote = await query(
      "SELECT vote_id FROM votes WHERE voter_id = $1 AND position_id = $2",
      [voter_id, positionUUID]
    );

    if (existingVote.rows.length > 0) {
      // Already recorded — return success (idempotent)
      return res.status(200).json({
        success: true,
        message: "Vote already recorded",
        already_recorded: true,
      });
    }

    // Generate vote hash
    const voteHash = tx_hash || generateVoteHash(voter_id, candidateUUID, positionUUID);

    // Insert vote into DB
    const insertResult = await query(
      `INSERT INTO votes (voter_id, candidate_id, position_id, vote_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING vote_id, created_at`,
      [voter_id, candidateUUID, positionUUID, voteHash]
    );

    res.status(201).json({
      success: true,
      message: "Vote recorded successfully",
      vote: {
        id: insertResult.rows[0].vote_id,
        position_id: positionUUID,
        candidate_id: candidateUUID,
        vote_hash: voteHash,
        timestamp: insertResult.rows[0].created_at,
      },
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(200).json({
        success: true,
        message: "Vote already recorded",
        already_recorded: true,
      });
    }
    next(error);
  }
};

const castVote = async (req, res, next) => {
  try {
    const { candidate_id, position_id } = req.body;
    const voter_id = req.user.id;

    if (!candidate_id || !position_id) {
      return res.status(400).json({
        success: false,
        message: "Candidate ID and Position ID are required",
      });
    }

    // Convert position_id to UUID if needed
    const positionUUID = await getPositionUUID(position_id);
    if (!positionUUID) {
      return res.status(404).json({
        success: false,
        message: "Position not found",
      });
    }

    // Check if already voted
    const existingVoteQuery = `
      SELECT vote_id FROM votes
      WHERE voter_id = $1 AND position_id = $2
    `;
    const existingVote = await query(existingVoteQuery, [
      voter_id,
      positionUUID,
    ]);

    if (existingVote.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "You have already voted for this position",
      });
    }

    // Check if candidate exists and belongs to position
    const candidateQuery = `
      SELECT c.id, u.reg_number
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      WHERE c.id = $1 AND c.position_id = $2
    `;
    const candidateResult = await query(candidateQuery, [
      candidate_id,
      positionUUID,
    ]);

    if (candidateResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid candidate for this position",
      });
    }

    // Get position name
    const positionQuery = "SELECT id, name FROM positions WHERE id = $1";
    const positionResult = await query(positionQuery, [positionUUID]);

    if (positionResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Position not found",
      });
    }

    // Generate vote hash
    const voteHash = generateVoteHash(voter_id, candidate_id, positionUUID);

    // Insert vote
    const insertVoteQuery = `
      INSERT INTO votes (voter_id, candidate_id, position_id, vote_hash)
      VALUES ($1, $2, $3, $4)
      RETURNING vote_id, created_at
    `;
    const voteResult = await query(insertVoteQuery, [
      voter_id,
      candidate_id,
      positionUUID,
      voteHash,
    ]);

    const vote = voteResult.rows[0];

    res.status(201).json({
      success: true,
      message: "Vote cast successfully",
      vote: {
        id: vote.vote_id,
        position: positionResult.rows[0].name,
        candidate_reg_number: candidateResult.rows[0].reg_number,
        vote_hash: voteHash,
        timestamp: vote.created_at,
      },
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "You have already voted for this position",
      });
    }
    next(error);
  }
};

const getVoterHistory = async (req, res, next) => {
  try {
    const voter_id = req.user.id;

    const historyQuery = `
      SELECT 
        v.vote_id,
        v.position_id,
        p.name as position_name,
        v.created_at,
        v.vote_hash
      FROM votes v
      JOIN positions p ON v.position_id = p.id
      WHERE v.voter_id = $1
      ORDER BY p.name ASC
    `;
    const result = await query(historyQuery, [voter_id]);

    res.status(200).json({
      success: true,
      count: result.rows.length,
      votes: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

const hasVotedForPosition = async (req, res, next) => {
  try {
    const { positionId } = req.params;
    const voter_id = req.user.id;

    // Convert position_id to UUID if needed
    const positionUUID = await getPositionUUID(positionId);
    if (!positionUUID) {
      return res.status(200).json({
        success: true,
        has_voted: false,
        position_id: positionId,
      });
    }

    const checkQuery = `
      SELECT vote_id FROM votes
      WHERE voter_id = $1 AND position_id = $2
    `;
    const result = await query(checkQuery, [voter_id, positionUUID]);

    res.status(200).json({
      success: true,
      has_voted: result.rows.length > 0,
      position_id: positionId,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  castVote,
  recordBlockchainVote,
  getVoterHistory,
  hasVotedForPosition,
};
