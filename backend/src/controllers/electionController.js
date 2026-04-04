// src/controllers/electionController.js

const { query } = require("../config/database");

/**
 * GET CURRENT ELECTION STATUS
 * Returns the active election with calculated open/close status
 */
const getCurrentElection = async (req, res, next) => {
  try {
    const electionQuery = `
      SELECT * FROM elections
      ORDER BY created_at DESC
      LIMIT 1
    `;
    const result = await query(electionQuery);

    if (result.rows.length === 0) {
      return res.status(200).json({
        success: true,
        election: {
          title: "MUT Student Leadership Elections 2026",
          description: "Annual student leadership elections",
          start_date: null,
          end_date: null,
          is_active: false,
          is_open: false,
          remaining: "Not started",
        },
      });
    }

    const election = result.rows[0];
    const now = new Date();
    const startDate = election.start_date
      ? new Date(election.start_date)
      : null;
    const endDate = election.end_date ? new Date(election.end_date) : null;

    let isOpen = false;
    let remainingText = "Not started";

    if (election.is_active && startDate && endDate) {
      if (now < startDate) {
        isOpen = false;
        remainingText = "Not started";
      } else if (now > endDate) {
        isOpen = false;
        remainingText = "Election ended";
        // Auto-close if expired
        if (election.is_active) {
          await query(
            `UPDATE elections SET is_active = false, updated_at = NOW() WHERE id = $1`,
            [election.id],
          );
        }
      } else {
        isOpen = true;
        const diff = endDate - now;
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % 86400000) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % 3600000) / (1000 * 60));
        remainingText =
          days > 0
            ? `${days}d ${hours}h remaining`
            : `${hours}h ${minutes}m remaining`;
      }
    }

    res.status(200).json({
      success: true,
      election: {
        id: election.id,
        title: election.title,
        description: election.description,
        start_date: startDate,
        end_date: endDate,
        is_active: election.is_active,
        is_open: isOpen,
        remaining: remainingText,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * OPEN ELECTION - Sets 24-hour voting period from now
 */
const openElection = async (req, res, next) => {
  try {
    const now = new Date();
    const endDate = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours from now

    // Get the current election
    const currentResult = await query(`
      SELECT id FROM elections ORDER BY created_at DESC LIMIT 1
    `);

    if (currentResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No election found. Please create an election first.",
      });
    }

    const electionId = currentResult.rows[0].id;

    // Update the election
    const updateQuery = `
      UPDATE elections 
      SET start_date = $1, 
          end_date = $2, 
          is_active = true, 
          updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `;

    const result = await query(updateQuery, [now, endDate, electionId]);

    res.status(200).json({
      success: true,
      message: "Election opened successfully! Voting will close in 24 hours.",
      election: {
        id: result.rows[0].id,
        start_date: result.rows[0].start_date,
        end_date: result.rows[0].end_date,
        is_active: true,
        is_open: true,
        remaining: "24h 0m remaining",
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * CLOSE ELECTION - Immediately ends the election
 */
const closeElection = async (req, res, next) => {
  try {
    // Get the current election
    const currentResult = await query(`
      SELECT id FROM elections ORDER BY created_at DESC LIMIT 1
    `);

    if (currentResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No election found.",
      });
    }

    const electionId = currentResult.rows[0].id;

    // Update the election
    const updateQuery = `
      UPDATE elections 
      SET is_active = false, 
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;

    const result = await query(updateQuery, [electionId]);

    res.status(200).json({
      success: true,
      message: "Election closed successfully.",
      election: {
        id: result.rows[0].id,
        is_active: false,
        is_open: false,
        remaining: "Election ended",
      },
    });
  } catch (error) {
    next(error);
  }
};

const getAllElections = async (req, res, next) => {
  try {
    const result = await query(
      "SELECT * FROM elections ORDER BY created_at DESC",
    );
    res.status(200).json({
      success: true,
      elections: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

const createElection = async (req, res, next) => {
  try {
    const { title, description } = req.body;
    const result = await query(
      `INSERT INTO elections (title, description, is_active)
       VALUES ($1, $2, false)
       RETURNING *`,
      [
        title || "MUT Student Leadership Elections 2026",
        description || "Annual student leadership elections",
      ],
    );
    res.status(201).json({
      success: true,
      election: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const updateElection = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description, start_date, end_date, is_active } = req.body;
    const result = await query(
      `UPDATE elections 
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           start_date = COALESCE($3, start_date),
           end_date = COALESCE($4, end_date),
           is_active = COALESCE($5, is_active),
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [title, description, start_date, end_date, is_active, id],
    );
    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Election not found" });
    }
    res.status(200).json({
      success: true,
      election: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCurrentElection,
  openElection,
  closeElection,
  getAllElections,
  createElection,
  updateElection,
};
