// src/controllers/blockchainController.js

const blockchainReaderService = require("../services/blockchainReaderService");

const getElectionStatus = async (req, res, next) => {
  try {
    const electionDetails = await blockchainReaderService.getElectionDetails();
    res.status(200).json({
      success: true,
      election: electionDetails,
    });
  } catch (error) {
    next(error);
  }
};

const checkVoteStatus = async (req, res, next) => {
  try {
    const { positionId } = req.params;
    const user = req.user;

    if (!user.blockchain_address) {
      return res.status(400).json({
        success: false,
        message: "User does not have a blockchain address registered",
      });
    }

    const hasVoted = await blockchainReaderService.hasVotedForPosition(
      user.blockchain_address,
      positionId,
    );

    res.status(200).json({
      success: true,
      hasVoted,
      positionId: parseInt(positionId),
    });
  } catch (error) {
    next(error);
  }
};

const getPositionResults = async (req, res, next) => {
  try {
    const { positionId } = req.params;
    const blockchainResults =
      await blockchainReaderService.getPositionResults(positionId);

    const { query } = require("../config/database");

    const candidatesQuery = `
      SELECT 
        c.id,
        c.blockchain_id,
        c.user_id,
        c.manifesto,
        u.reg_number,
        s.name as school,
        d.name as department,
        t.name as team_name,
        t.color as team_color
      FROM candidates c
      JOIN users u ON c.user_id = u.id
      JOIN schools s ON u.school_id = s.id
      JOIN departments d ON u.department_id = d.id
      LEFT JOIN teams t ON c.team_id = t.id
      WHERE c.blockchain_id IS NOT NULL
    `;

    const candidatesResult = await query(candidatesQuery);
    const candidatesMap = {};

    candidatesResult.rows.forEach((cand) => {
      candidatesMap[cand.blockchain_id] = cand;
    });

    const results = blockchainResults.map((result) => {
      const candidateInfo = candidatesMap[result.candidateId] || {};
      return { ...result, ...candidateInfo };
    });

    res.status(200).json({
      success: true,
      positionId: parseInt(positionId),
      results,
    });
  } catch (error) {
    next(error);
  }
};

const getBlockchainStats = async (req, res, next) => {
  try {
    const totalVotes = await blockchainReaderService.getTotalVotes();
    const positionCount = await blockchainReaderService.getPositionCount();
    const candidateCount = await blockchainReaderService.getCandidateCount();
    const electionDetails = await blockchainReaderService.getElectionDetails();

    res.status(200).json({
      success: true,
      stats: {
        totalVotes,
        positionCount,
        candidateCount,
        electionActive: electionDetails.isActive,
        electionOpen: electionDetails.isOpen,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getElectionStatus,
  checkVoteStatus,
  getPositionResults,
  getBlockchainStats,
};
