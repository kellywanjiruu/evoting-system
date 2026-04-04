// src/controllers/userController.js

const { query } = require("../config/database");

const getCurrentUser = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const userQuery = `
      SELECT 
        u.id,
        u.reg_number,
        u.name,
        u.role,
        s.name as school,
        d.name as department,
        u.created_at
      FROM users u
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.id = $1
    `;

    const result = await query(userQuery, [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const user = result.rows[0];

    if (user.role === "voter") {
      const positionsQuery = "SELECT COUNT(*) as total FROM positions";
      const positionsResult = await query(positionsQuery);
      const totalPositions = parseInt(positionsResult.rows[0].total) || 7;

      let votesCast = 0;
      try {
        const votesQuery =
          "SELECT COUNT(*) as voted FROM votes WHERE voter_id = $1";
        const votesResult = await query(votesQuery, [userId]);
        votesCast = parseInt(votesResult.rows[0].voted);
      } catch (error) {
        votesCast = 0;
      }

      const hasVotedAll = votesCast === totalPositions;

      return res.status(200).json({
        success: true,
        user: {
          id: user.id,
          reg_number: user.reg_number,
          name: user.name || user.reg_number,
          role: user.role,
          school: user.school,
          department: user.department,
          voting_status: {
            total_positions: totalPositions,
            votes_cast: votesCast,
            has_voted_all: hasVotedAll,
          },
        },
      });
    }

    res.status(200).json({
      success: true,
      user: {
        id: user.id,
        reg_number: user.reg_number,
        name: user.name || user.reg_number,
        role: user.role,
        school: user.school,
        department: user.department,
      },
    });
  } catch (error) {
    next(error);
  }
};

const checkUserExists = async (req, res, next) => {
  try {
    const { reg } = req.query;

    if (!reg) {
      return res.status(400).json({
        success: false,
        message: "Admission number is required",
      });
    }

    const result = await query(
      "SELECT id, name FROM users WHERE reg_number = $1",
      [reg],
    );

    if (result.rows.length > 0) {
      res.json({
        success: true,
        exists: true,
        userId: result.rows[0].id,
        name: result.rows[0].name,
      });
    } else {
      res.json({
        success: true,
        exists: false,
        userId: null,
        name: null,
      });
    }
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCurrentUser,
  checkUserExists,
};
