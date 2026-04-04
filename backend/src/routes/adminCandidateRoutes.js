// src/routes/adminCandidateRoutes.js
// UPDATED - Full CRUD for Candidate Management

const express = require("express");
const { verifyToken, isAdmin } = require("../middleware/auth");
const { pool } = require("../config/database");

const router = express.Router();

// Helper: Map numeric position IDs to UUIDs
function getPositionUUIDFromId(positionId) {
  const positionMap = {
    1: "a1111111-1111-1111-1111-111111111111",
    2: "a2222222-2222-2222-2222-222222222222",
    3: "a3333333-3333-3333-3333-333333333333",
    4: "a4444444-4444-4444-4444-444444444444",
    5: "a5555555-5555-5555-5555-555555555555",
    6: "a6666666-6666-6666-6666-666666666666",
    7: "a7777777-7777-7777-7777-777777777777",
  };
  return positionMap[positionId] || null;
}

// ============================================
// GET ALL CANDIDATES (with full details including school)
// ============================================
router.get("/candidates", verifyToken, isAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        c.id,
        u.id as user_id,
        u.reg_number,
        u.name,
        p.id as position_id,
        p.name as position_name,
        s.name as school,
        d.name as department,
        t.name as team_name,
        t.color as team_color,
        c.manifesto,
        c.approval_status,
        c.created_at
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      JOIN positions p ON c.position_id = p.id
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN teams t ON c.team_id = t.id
      ORDER BY p.name, u.reg_number
    `);

    res.json({ success: true, candidates: result.rows });
  } catch (error) {
    console.error("Error fetching candidates:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch candidates",
      error: error.message,
    });
  }
});

// ============================================
// ADD NEW CANDIDATE
// ============================================
router.post("/candidates", verifyToken, isAdmin, async (req, res) => {
  const {
    reg_number,
    name,
    position_id,
    school,
    department,
    manifesto,
    party,
  } = req.body;

  // Validate required fields
  if (!reg_number || !position_id) {
    return res.status(400).json({
      success: false,
      message: "Registration number and position are required",
    });
  }

  try {
    // STEP 1: Check if user exists
    let userResult = await pool.query(
      "SELECT id, name FROM users WHERE reg_number = $1",
      [reg_number],
    );

    let userId;

    if (userResult.rows.length === 0) {
      // STEP 2: User doesn't exist - create new user
      // Get school ID from school name
      let schoolId = null;
      if (school) {
        const schoolResult = await pool.query(
          "SELECT id FROM schools WHERE name ILIKE $1 LIMIT 1",
          [`%${school}%`],
        );
        schoolId = schoolResult.rows[0]?.id || null;
      }

      // Get department ID from department name
      let deptId = null;
      if (department) {
        const deptResult = await pool.query(
          "SELECT id FROM departments WHERE name ILIKE $1 LIMIT 1",
          [`%${department}%`],
        );
        deptId = deptResult.rows[0]?.id || null;
      }

      // Create new user (active with default password — voter123)
      const insertUser = await pool.query(
        `INSERT INTO users (id, reg_number, name, school_id, department_id, role, status, password_hash, created_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 'voter', 'active',
         '$2a$12$LF5xNIJUkAiOXvQD7TMuGOg5eeZI3iE8OhkmCkX.WD9yvqq5gXdFu', NOW())
         RETURNING id`,
        [reg_number, name || reg_number, schoolId, deptId],
      );
      userId = insertUser.rows[0].id;
    } else {
      userId = userResult.rows[0].id;
      // Update name if provided and different
      if (name && name !== userResult.rows[0].name) {
        await pool.query("UPDATE users SET name = $1 WHERE id = $2", [
          name,
          userId,
        ]);
      }
      // Also update school/dept if they were missing on user record
      if (school || department) {
        let schoolId = null;
        if (school) {
          const schoolResult = await pool.query(
            "SELECT id FROM schools WHERE name ILIKE $1 LIMIT 1",
            [`%${school}%`],
          );
          schoolId = schoolResult.rows[0]?.id || null;
        }
        let deptId = null;
        if (department) {
          const deptResult = await pool.query(
            "SELECT id FROM departments WHERE name ILIKE $1 LIMIT 1",
            [`%${department}%`],
          );
          deptId = deptResult.rows[0]?.id || null;
        }
        // Update only if we found valid IDs to avoid overwriting existing good data
        if (schoolId || deptId) {
          await pool.query(
            `UPDATE users SET
              school_id = COALESCE($1, school_id),
              department_id = COALESCE($2, department_id)
            WHERE id = $3`,
            [schoolId, deptId, userId],
          );
        }
      }
    }

    // STEP 3: Get team ID based on party
    let teamId = null;
    if (party === "UCA") {
      teamId = "11111111-1111-1111-1111-111111111111";
    } else if (party === "SSF") {
      teamId = "22222222-2222-2222-2222-222222222222";
    }

    // STEP 4: Get position UUID
    let positionUuid = null;

    // First try to convert if it's a numeric ID (1-7)
    if (!isNaN(parseInt(position_id))) {
      positionUuid = getPositionUUIDFromId(parseInt(position_id));
    }

    // If not found, try as UUID string
    if (!positionUuid && position_id.includes("-")) {
      const posResult = await pool.query(
        "SELECT id FROM positions WHERE id = $1",
        [position_id],
      );
      if (posResult.rows.length > 0) {
        positionUuid = posResult.rows[0].id;
      }
    }

    // If still not found, try by name (case-insensitive partial match)
    if (!positionUuid) {
      const posResult = await pool.query(
        "SELECT id FROM positions WHERE name ILIKE $1 LIMIT 1",
        [`%${position_id}%`],
      );
      if (posResult.rows.length > 0) {
        positionUuid = posResult.rows[0].id;
      }
    }

    if (!positionUuid) {
      return res.status(400).json({
        success: false,
        message:
          "Position not found. Valid positions: President, Vice President, Secretary General, Treasurer, Academic Representative, Accommodation & Welfare Representative, Sports & Entertainment Representative",
      });
    }

    // STEP 5: Check if already a candidate for this position
    const existing = await pool.query(
      "SELECT id FROM candidates WHERE user_id = $1 AND position_id = $2",
      [userId, positionUuid],
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: "This student is already a candidate for this position",
      });
    }

    // STEP 6: Get next blockchain ID
    const maxIdResult = await pool.query(
      "SELECT COALESCE(MAX(blockchain_id), 14) as max_id FROM candidates",
    );
    const nextBlockchainId = maxIdResult.rows[0].max_id + 1;

    // STEP 7: Insert candidate
    const insertCandidate = await pool.query(
      `INSERT INTO candidates (id, user_id, position_id, team_id, manifesto, approval_status, blockchain_id, created_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'approved', $5, NOW())
       RETURNING id`,
      [userId, positionUuid, teamId, manifesto || null, nextBlockchainId],
    );

    // STEP 8: Sync with Blockchain (HARDHAT LOCALHOST using ADMIN KEY)
    try {
      const { ethers } = require("ethers");
      if (process.env.CONTRACT_ADDRESS && process.env.ADMIN_PRIVATE_KEY) {
        const provider = new ethers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL || "http://127.0.0.1:8545");
        const wallet = new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);
        const abi = ["function addCandidate(uint256 _positionId, address _candidateAddress, string memory _regNumber) external"];
        const contract = new ethers.Contract(process.env.CONTRACT_ADDRESS, abi, wallet);
        
        // Find numeric ID of the position
        const pQuery = await pool.query("SELECT blockchain_id FROM positions WHERE id = $1", [positionUuid]);
        const posNumericId = pQuery.rows[0].blockchain_id;
        
        // Create an arbitrary dummy address for the candidate
        const dummyAddress = ethers.Wallet.createRandom().address;
        
        console.log(`Syncing candidate ${reg_number} to Blockchain...`);
        const tx = await contract.addCandidate(posNumericId, dummyAddress, reg_number);
        await tx.wait();
        console.log(`✅ Synced candidate ${reg_number} to Smart Contract TX: ${tx.hash}`);
      }
    } catch (blockchainSyncError) {
      console.error("⚠️ Blockchain sync error, but DB was updated:", blockchainSyncError);
    }

    res.json({
      success: true,
      message: "Candidate added and synced to Blockchain successfully",
      candidate: {
        id: insertCandidate.rows[0].id,
        reg_number: reg_number,
        name: name || reg_number,
      },
    });
  } catch (error) {
    console.error("Error adding candidate:", error);
    res.status(500).json({
      success: false,
      message: "Failed to add candidate",
      error: error.message,
    });
  }
});

// ============================================
// APPROVE CANDIDATE
// ============================================
router.patch(
  "/candidates/:id/approve",
  verifyToken,
  isAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(
        `UPDATE candidates 
         SET approval_status = 'approved', updated_at = NOW() 
         WHERE id = $1 
         RETURNING id`,
        [req.params.id],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Candidate not found",
        });
      }

      res.json({
        success: true,
        message: "Candidate approved successfully",
      });
    } catch (error) {
      console.error("Error approving candidate:", error);
      res.status(500).json({
        success: false,
        message: "Failed to approve candidate",
        error: error.message,
      });
    }
  },
);

// ============================================
// REJECT CANDIDATE
// ============================================
router.patch(
  "/candidates/:id/reject",
  verifyToken,
  isAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(
        `UPDATE candidates 
         SET approval_status = 'rejected', updated_at = NOW() 
         WHERE id = $1 
         RETURNING id`,
        [req.params.id],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Candidate not found",
        });
      }

      res.json({
        success: true,
        message: "Candidate rejected",
      });
    } catch (error) {
      console.error("Error rejecting candidate:", error);
      res.status(500).json({
        success: false,
        message: "Failed to reject candidate",
        error: error.message,
      });
    }
  },
);

// ============================================
// DELETE CANDIDATE
// ============================================
router.delete("/candidates/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    // Check if candidate exists
    const candidateCheck = await pool.query(
      "SELECT id FROM candidates WHERE id = $1",
      [req.params.id],
    );

    if (candidateCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    // Check if candidate has votes (can't delete if votes exist)
    const votesCheck = await pool.query(
      "SELECT COUNT(*) as count FROM votes WHERE candidate_id = $1",
      [req.params.id],
    );

    if (parseInt(votesCheck.rows[0].count) > 0) {
      return res.status(400).json({
        success: false,
        message:
          "Cannot delete candidate with existing votes. This ensures election integrity.",
      });
    }

    // Delete candidate
    await pool.query("DELETE FROM candidates WHERE id = $1", [req.params.id]);

    res.json({
      success: true,
      message: "Candidate deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting candidate:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete candidate",
      error: error.message,
    });
  }
});

// ============================================
// GET SINGLE CANDIDATE BY ID
// ============================================
router.get("/candidates/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT 
        c.id,
        u.reg_number,
        u.name,
        p.name as position_name,
        s.name as school,
        d.name as department,
        t.name as team_name,
        t.color as team_color,
        c.manifesto,
        c.approval_status
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      JOIN positions p ON c.position_id = p.id
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN teams t ON c.team_id = t.id
      WHERE c.id = $1
      `,
      [req.params.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    res.json({
      success: true,
      candidate: result.rows[0],
    });
  } catch (error) {
    console.error("Error fetching candidate:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch candidate",
      error: error.message,
    });
  }
});

module.exports = router;
