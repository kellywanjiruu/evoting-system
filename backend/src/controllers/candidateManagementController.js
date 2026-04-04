// src/controllers/candidateManagementController.js

const { query } = require("../config/database");
const auditService = require("../services/auditService");

const addCandidate = async (req, res, next) => {
  try {
    const { user_id, position_id, team_id, manifesto, approval_status } =
      req.body;
    const adminId = req.user.id;

    // Check if user exists and is a voter
    const userCheck = await query(
      "SELECT id, role, reg_number, name FROM users WHERE id = $1",
      [user_id],
    );

    if (userCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (userCheck.rows[0].role !== "voter") {
      return res.status(400).json({
        success: false,
        message: "Only voters can be candidates",
      });
    }

    // Check if position exists
    const positionCheck = await query(
      "SELECT id FROM positions WHERE id = $1",
      [position_id],
    );

    if (positionCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Position not found",
      });
    }

    // Check if user is already a candidate for this position
    const existingCandidate = await query(
      "SELECT id FROM candidates WHERE user_id = $1 AND position_id = $2",
      [user_id, position_id],
    );

    if (existingCandidate.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "User is already a candidate for this position",
      });
    }

    // Insert candidate with pending status by default
    const insertQuery = `
      INSERT INTO candidates (user_id, position_id, team_id, manifesto, approval_status)
      VALUES ($1, $2, $3, $4, 'pending')
      RETURNING id, created_at, approval_status
    `;

    const result = await query(insertQuery, [
      user_id,
      position_id,
      team_id || null,
      manifesto,
    ]);

    const candidate = result.rows[0];

    await auditService.log({
      userId: adminId,
      action: "ADD_CANDIDATE",
      entityType: "candidate",
      entityId: candidate.id,
      details: { user_id, position_id, approval_status: "pending" },
      ipAddress: req.ip,
    });

    // Fetch full candidate details
    const candidateDetails = await query(
      `
      SELECT
        c.id,
        c.user_id,
        c.position_id,
        c.team_id,
        c.manifesto,
        c.approval_status,
        c.created_at,
        u.reg_number,
        u.name,
        p.name as position_name,
        t.name as team_name,
        t.color as team_color
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      JOIN positions p ON c.position_id = p.id
      LEFT JOIN teams t ON c.team_id = t.id
      WHERE c.id = $1
      `,
      [candidate.id],
    );

    res.status(201).json({
      success: true,
      message: "Candidate added successfully (pending approval)",
      candidate: candidateDetails.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const updateCandidate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const adminId = req.user.id;

    const fields = Object.keys(updates);
    const values = Object.values(updates);

    if (fields.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No fields to update",
      });
    }

    const setClause = fields
      .map((field, index) => `${field} = $${index + 1}`)
      .join(", ");
    values.push(id);

    const updateQuery = `
      UPDATE candidates
      SET ${setClause}, updated_at = NOW()
      WHERE id = $${values.length}
      RETURNING id
    `;

    const result = await query(updateQuery, values);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    await auditService.log({
      userId: adminId,
      action: "UPDATE_CANDIDATE",
      entityType: "candidate",
      entityId: id,
      details: updates,
      ipAddress: req.ip,
    });

    const candidateDetails = await query(
      `
      SELECT
        c.id,
        c.user_id,
        c.position_id,
        c.team_id,
        c.manifesto,
        c.approval_status,
        c.created_at,
        u.reg_number,
        u.name,
        p.name as position_name,
        t.name as team_name,
        t.color as team_color
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      JOIN positions p ON c.position_id = p.id
      LEFT JOIN teams t ON c.team_id = t.id
      WHERE c.id = $1
      `,
      [id],
    );

    res.status(200).json({
      success: true,
      message: "Candidate updated successfully",
      candidate: candidateDetails.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const deleteCandidate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const adminId = req.user.id;

    // Check if candidate has any votes
    const voteCheck = await query(
      "SELECT COUNT(*) as vote_count FROM votes WHERE candidate_id = $1",
      [id],
    );

    if (parseInt(voteCheck.rows[0].vote_count) > 0) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete candidate with existing votes",
      });
    }

    const deleteQuery =
      "DELETE FROM candidates WHERE id = $1 RETURNING user_id, position_id";
    const result = await query(deleteQuery, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    await auditService.log({
      userId: adminId,
      action: "DELETE_CANDIDATE",
      entityType: "candidate",
      entityId: id,
      details: result.rows[0],
      ipAddress: req.ip,
    });

    res.status(200).json({
      success: true,
      message: "Candidate deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

const approveCandidate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const adminId = req.user.id;

    const updateQuery = `
      UPDATE candidates
      SET approval_status = 'approved', updated_at = NOW()
      WHERE id = $1
      RETURNING id
    `;

    const result = await query(updateQuery, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    await auditService.log({
      userId: adminId,
      action: "APPROVE_CANDIDATE",
      entityType: "candidate",
      entityId: id,
      ipAddress: req.ip,
    });

    // Get updated candidate details
    const candidateDetails = await query(
      `
      SELECT
        c.id,
        c.user_id,
        c.position_id,
        c.team_id,
        c.manifesto,
        c.approval_status,
        c.created_at,
        u.reg_number,
        u.name,
        p.name as position_name,
        t.name as team_name,
        t.color as team_color
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      JOIN positions p ON c.position_id = p.id
      LEFT JOIN teams t ON c.team_id = t.id
      WHERE c.id = $1
      `,
      [id],
    );

    res.status(200).json({
      success: true,
      message: "Candidate approved successfully",
      candidate: candidateDetails.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const rejectCandidate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const adminId = req.user.id;

    const updateQuery = `
      UPDATE candidates
      SET approval_status = 'rejected', updated_at = NOW()
      WHERE id = $1
      RETURNING id
    `;

    const result = await query(updateQuery, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    await auditService.log({
      userId: adminId,
      action: "REJECT_CANDIDATE",
      entityType: "candidate",
      entityId: id,
      ipAddress: req.ip,
    });

    res.status(200).json({
      success: true,
      message: "Candidate rejected",
    });
  } catch (error) {
    next(error);
  }
};

const getAllCandidatesAdmin = async (req, res, next) => {
  try {
    const { position_id, approval_status, team_id } = req.query;

    let whereConditions = [];
    let params = [];
    let paramCount = 1;

    if (position_id) {
      whereConditions.push(`c.position_id = $${paramCount++}`);
      params.push(position_id);
    }

    if (approval_status) {
      whereConditions.push(`c.approval_status = $${paramCount++}`);
      params.push(approval_status);
    }

    if (team_id) {
      whereConditions.push(`c.team_id = $${paramCount++}`);
      params.push(team_id);
    }

    const whereClause =
      whereConditions.length > 0
        ? `WHERE ${whereConditions.join(" AND ")}`
        : "";

    const candidatesQuery = `
      SELECT
        c.id,
        c.user_id,
        c.position_id,
        c.team_id,
        c.manifesto,
        c.approval_status,
        c.created_at,
        u.reg_number,
        u.name,
        p.name as position_name,
        t.name as team_name,
        t.color as team_color,
        (SELECT COUNT(*) FROM votes WHERE candidate_id = c.id) as vote_count
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      JOIN positions p ON c.position_id = p.id
      LEFT JOIN teams t ON c.team_id = t.id
      ${whereClause}
      ORDER BY p.name, u.reg_number
    `;

    const result = await query(candidatesQuery, params);

    res.status(200).json({
      success: true,
      count: result.rows.length,
      candidates: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  addCandidate,
  updateCandidate,
  deleteCandidate,
  approveCandidate,
  rejectCandidate,
  getAllCandidatesAdmin,
};
