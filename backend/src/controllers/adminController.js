// src/controllers/adminController.js

const { query } = require('../config/database');

const getDashboardAnalytics = async (req, res, next) => {
  try {
    // Get total voters
    const totalVotersQuery = `
      SELECT COUNT(*) as total_voters
      FROM users
      WHERE role = 'voter'
    `;
    const totalVotersResult = await query(totalVotersQuery);
    const total_voters = parseInt(totalVotersResult.rows[0].total_voters);

    // Get total votes cast
    let total_votes_cast = 0;
    let voters_who_voted = 0;
    try {
      const totalVotesQuery = 'SELECT COUNT(*) as total_votes FROM votes';
      const totalVotesResult = await query(totalVotesQuery);
      total_votes_cast = parseInt(totalVotesResult.rows[0].total_votes);

      const votersWhoVotedQuery = 'SELECT COUNT(DISTINCT voter_id) as voters_voted FROM votes';
      const votersWhoVotedResult = await query(votersWhoVotedQuery);
      voters_who_voted = parseInt(votersWhoVotedResult.rows[0].voters_voted);
    } catch (error) {
      console.log('Votes table not found, returning 0 votes');
    }

    // Calculate turnout percentage
    const turnout_percentage = total_voters > 0
      ? ((voters_who_voted / total_voters) * 100).toFixed(2)
      : 0;

    // Get total positions
    const totalPositionsQuery = 'SELECT COUNT(*) as total FROM positions';
    const totalPositionsResult = await query(totalPositionsQuery);
    const total_positions = parseInt(totalPositionsResult.rows[0].total) || 7;

    // Get total candidates
    const totalCandidatesQuery = 'SELECT COUNT(*) as total FROM candidates WHERE approval_status = \'approved\'';
    const totalCandidatesResult = await query(totalCandidatesQuery);
    const total_candidates = parseInt(totalCandidatesResult.rows[0].total) || 14;

    res.status(200).json({
      success: true,
      analytics: {
        total_voters,
        voters_who_voted,
        total_votes_cast,
        turnout_percentage: parseFloat(turnout_percentage),
        total_positions,
        total_candidates,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getElectionResults = async (req, res, next) => {
  try {
    // Get all positions with their candidates and vote counts
    const resultsQuery = `
      SELECT 
        p.id as position_id,
        p.name as position_name,
        c.id as candidate_id,
        c.user_id,
        u.reg_number as candidate_reg_number,
        u.name as candidate_name,
        s.name as school,
        d.name as department,
        t.name as team_name,
        t.color as team_color,
        COUNT(v.vote_id) as vote_count
      FROM positions p
      LEFT JOIN candidates c ON p.id = c.position_id AND c.approval_status = 'approved'
      LEFT JOIN users u ON c.user_id = u.id
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN teams t ON c.team_id = t.id
      LEFT JOIN votes v ON c.id = v.candidate_id
      GROUP BY p.id, p.name, c.id, c.user_id, u.reg_number, u.name, s.name, d.name, t.name, t.color
      ORDER BY p.id, vote_count DESC
    `;

    const result = await query(resultsQuery);
    
    // Group results by position
    const groupedResults = {};
    
    result.rows.forEach(row => {
      if (!groupedResults[row.position_id]) {
        groupedResults[row.position_id] = {
          position_id: row.position_id,
          position_name: row.position_name,
          total_votes: 0,
          candidates: []
        };
      }
      
      if (row.candidate_id) {
        const voteCount = parseInt(row.vote_count) || 0;
        groupedResults[row.position_id].candidates.push({
          candidate_id: row.candidate_id,
          candidate_reg_number: row.candidate_reg_number || 'N/A',
          candidate_name: row.candidate_name || 'Candidate',
          school: row.school || 'N/A',
          department: row.department || 'N/A',
          team_name: row.team_name || 'Independent',
          team_color: row.team_color || '#78716c',
          vote_count: voteCount
        });
        groupedResults[row.position_id].total_votes += voteCount;
      }
    });
    
    // Convert to array and ensure each position has candidates
    const resultsArray = Object.values(groupedResults);
    
    // If no results, return empty array with positions
    if (resultsArray.length === 0) {
      const positionsQuery = 'SELECT id, name FROM positions ORDER BY id';
      const positionsResult = await query(positionsQuery);
      resultsArray.push(...positionsResult.rows.map(p => ({
        position_id: p.id,
        position_name: p.name,
        total_votes: 0,
        candidates: []
      })));
    }
    
    res.status(200).json({
      success: true,
      results: resultsArray,
    });
  } catch (error) {
    next(error);
  }
};

const getResultsByPosition = async (req, res, next) => {
  try {
    const { positionId } = req.params;

    const resultsQuery = `
      SELECT 
        p.id as position_id,
        p.name as position_name,
        c.id as candidate_id,
        u.reg_number as candidate_reg_number,
        u.name as candidate_name,
        s.name as school,
        d.name as department,
        t.name as team_name,
        t.color as team_color,
        COUNT(v.vote_id) as vote_count
      FROM positions p
      LEFT JOIN candidates c ON p.id = c.position_id AND c.approval_status = 'approved'
      LEFT JOIN users u ON c.user_id = u.id
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN teams t ON c.team_id = t.id
      LEFT JOIN votes v ON c.id = v.candidate_id
      WHERE p.id = $1
      GROUP BY p.id, p.name, c.id, u.reg_number, u.name, s.name, d.name, t.name, t.color
      ORDER BY vote_count DESC
    `;

    const result = await query(resultsQuery, [positionId]);
    
    if (result.rows.length === 0) {
      // Get position name
      const posQuery = 'SELECT id, name FROM positions WHERE id = $1';
      const posResult = await query(posQuery, [positionId]);
      return res.status(200).json({
        success: true,
        result: {
          position_id: parseInt(positionId),
          position_name: posResult.rows[0]?.name || 'Position',
          total_votes: 0,
          candidates: []
        }
      });
    }
    
    const position = {
      position_id: result.rows[0].position_id,
      position_name: result.rows[0].position_name,
      total_votes: 0,
      candidates: []
    };
    
    result.rows.forEach(row => {
      if (row.candidate_id) {
        const voteCount = parseInt(row.vote_count) || 0;
        position.candidates.push({
          candidate_id: row.candidate_id,
          candidate_reg_number: row.candidate_reg_number || 'N/A',
          candidate_name: row.candidate_name || 'Candidate',
          school: row.school || 'N/A',
          department: row.department || 'N/A',
          team_name: row.team_name || 'Independent',
          team_color: row.team_color || '#78716c',
          vote_count: voteCount
        });
        position.total_votes += voteCount;
      }
    });
    
    res.status(200).json({
      success: true,
      result: position,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardAnalytics,
  getElectionResults,
  getResultsByPosition,
};