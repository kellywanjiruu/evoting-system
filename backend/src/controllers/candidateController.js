// src/controllers/candidateController.js

const { query } = require("../config/database");

const getAllCandidates = async (req, res, next) => {
  try {
    const candidatesQuery = `
      SELECT 
        c.id,
        c.user_id,
        c.position_id,
        c.team_id,
        c.manifesto,
        c.approval_status,
        c.created_at,
        c.blockchain_id,
        u.reg_number,
        u.name,
        s.name as school,
        d.name as department,
        p.name as position_name,
        t.name as team_name,
        t.color as team_color
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      JOIN positions p ON c.position_id = p.id
      LEFT JOIN teams t ON c.team_id = t.id
      WHERE c.approval_status = 'approved'
      ORDER BY p.name, u.reg_number
    `;

    const result = await query(candidatesQuery);

    res.status(200).json({
      success: true,
      count: result.rows.length,
      candidates: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

const getCandidateById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const candidateQuery = `
      SELECT 
        c.id,
        c.user_id,
        c.position_id,
        c.team_id,
        c.manifesto,
        c.created_at,
        c.blockchain_id,
        u.reg_number,
        u.name,
        s.name as school,
        d.name as department,
        p.name as position_name,
        t.name as team_name,
        t.color as team_color
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      JOIN positions p ON c.position_id = p.id
      LEFT JOIN teams t ON c.team_id = t.id
      WHERE c.id = $1 AND c.approval_status = 'approved'
    `;

    const result = await query(candidateQuery, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    res.status(200).json({
      success: true,
      candidate: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const getCandidatesByPosition = async (req, res, next) => {
  try {
    const { positionId } = req.params;

    const candidatesQuery = `
      SELECT 
        c.id,
        c.user_id,
        c.position_id,
        c.team_id,
        c.manifesto,
        c.created_at,
        c.blockchain_id,
        u.reg_number,
        u.name,
        s.name as school,
        d.name as department,
        t.name as team_name,
        t.color as team_color
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN teams t ON c.team_id = t.id
      WHERE c.position_id = $1::uuid AND c.approval_status = 'approved'
      ORDER BY u.reg_number
    `;

    const result = await query(candidatesQuery, [positionId]);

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
  getAllCandidates,
  getCandidateById,
  getCandidatesByPosition,
};
