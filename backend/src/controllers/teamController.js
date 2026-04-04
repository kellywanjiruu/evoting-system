// src/controllers/teamController.js

const { query } = require("../config/database");
const auditService = require("../services/auditService");

const getAllTeams = async (req, res, next) => {
  try {
    const teamsQuery = `
      SELECT t.*, COUNT(c.id) as candidate_count
      FROM teams t
      LEFT JOIN candidates c ON t.id = c.team_id
      GROUP BY t.id
      ORDER BY t.name
    `;

    const result = await query(teamsQuery);

    res.status(200).json({
      success: true,
      count: result.rows.length,
      teams: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

const getTeamById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const teamQuery = `
      SELECT t.*, COUNT(c.id) as candidate_count
      FROM teams t
      LEFT JOIN candidates c ON t.id = c.team_id
      WHERE t.id = $1
      GROUP BY t.id
    `;

    const result = await query(teamQuery, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }

    res.status(200).json({
      success: true,
      team: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

const createTeam = async (req, res, next) => {
  try {
    const { name, description, logo_url, color } = req.body;
    const adminId = req.user.id;

    const insertQuery = `
      INSERT INTO teams (name, description, logo_url, color)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;

    const result = await query(insertQuery, [
      name,
      description || null,
      logo_url || null,
      color || null,
    ]);
    const team = result.rows[0];

    await auditService.log({
      userId: adminId,
      action: "CREATE_TEAM",
      entityType: "team",
      entityId: team.id,
      details: { name },
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      message: "Team created successfully",
      team,
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Team name already exists",
      });
    }
    next(error);
  }
};

const updateTeam = async (req, res, next) => {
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
      UPDATE teams
      SET ${setClause}, updated_at = NOW()
      WHERE id = $${values.length}
      RETURNING *
    `;

    const result = await query(updateQuery, values);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }

    const team = result.rows[0];

    await auditService.log({
      userId: adminId,
      action: "UPDATE_TEAM",
      entityType: "team",
      entityId: team.id,
      details: updates,
      ipAddress: req.ip,
    });

    res.status(200).json({
      success: true,
      message: "Team updated successfully",
      team,
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Team name already exists",
      });
    }
    next(error);
  }
};

const deleteTeam = async (req, res, next) => {
  try {
    const { id } = req.params;
    const adminId = req.user.id;

    if (id === "00000000-0000-0000-0000-000000000001") {
      return res.status(403).json({
        success: false,
        message: "Cannot delete the Independent team",
      });
    }

    const candidateCheck = await query(
      "SELECT COUNT(*) as count FROM candidates WHERE team_id = $1",
      [id],
    );

    if (parseInt(candidateCheck.rows[0].count) > 0) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete team with existing candidates",
      });
    }

    const deleteQuery = "DELETE FROM teams WHERE id = $1 RETURNING name";
    const result = await query(deleteQuery, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }

    await auditService.log({
      userId: adminId,
      action: "DELETE_TEAM",
      entityType: "team",
      entityId: id,
      details: { name: result.rows[0].name },
      ipAddress: req.ip,
    });

    res.status(200).json({
      success: true,
      message: "Team deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllTeams,
  getTeamById,
  createTeam,
  updateTeam,
  deleteTeam,
};
