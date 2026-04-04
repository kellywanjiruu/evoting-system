// src/controllers/positionController.js

const { query } = require("../config/database");

const getAllPositions = async (req, res, next) => {
  try {
    const positionsQuery = `
      SELECT id, name, description
      FROM positions
      ORDER BY name ASC
    `;

    const result = await query(positionsQuery);

    res.status(200).json({
      success: true,
      count: result.rows.length,
      positions: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

const getPositionById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const positionQuery = `
      SELECT id, name, description
      FROM positions
      WHERE id = $1
    `;

    const result = await query(positionQuery, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Position not found",
      });
    }

    res.status(200).json({
      success: true,
      position: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllPositions,
  getPositionById,
};
