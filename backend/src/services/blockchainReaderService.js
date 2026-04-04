// src/services/blockchainReaderService.js

const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

class BlockchainReaderService {
  constructor() {
    this.provider = null;
    this.contract = null;
    this.contractAddress = process.env.CONTRACT_ADDRESS;
    this.rpcUrl = process.env.BLOCKCHAIN_RPC_URL;
  }

  async initialize() {
    try {
      this.provider = new ethers.JsonRpcProvider(this.rpcUrl);

      const abiPath = path.join(
        __dirname,
        "../../../blockchain/deployments/VotingSystem-ABI.json",
      );
      const abi = JSON.parse(fs.readFileSync(abiPath, "utf8"));

      this.contract = new ethers.Contract(
        this.contractAddress,
        abi,
        this.provider,
      );

      console.log("✅ Blockchain Reader Service initialized");
      console.log("📍 Contract:", this.contractAddress);

      return true;
    } catch (error) {
      console.error(
        "❌ Blockchain Reader Service initialization failed:",
        error.message,
      );
      return false;
    }
  }

  async getElectionDetails() {
    try {
      const details = await this.contract.getElectionDetails();
      return {
        title: details[0],
        description: details[1],
        startTime: Number(details[2]),
        endTime: Number(details[3]),
        isActive: details[4],
        isOpen: details[5],
      };
    } catch (error) {
      console.error("Error fetching election details:", error);
      throw error;
    }
  }

  async hasVotedForPosition(voterAddress, positionId) {
    try {
      return await this.contract.hasVotedForPosition(voterAddress, positionId);
    } catch (error) {
      console.error("Error checking vote status:", error);
      return false;
    }
  }

  async getPositionResults(positionId) {
    try {
      const [candidateIds, voteCounts] =
        await this.contract.getPositionResults(positionId);
      const results = [];
      for (let i = 0; i < candidateIds.length; i++) {
        results.push({
          candidateId: Number(candidateIds[i]),
          voteCount: Number(voteCounts[i]),
        });
      }
      return results;
    } catch (error) {
      console.error("Error fetching position results:", error);
      throw error;
    }
  }

  async getCandidate(candidateId) {
    try {
      const candidate = await this.contract.candidates(candidateId);
      return {
        id: Number(candidate.id),
        positionId: Number(candidate.positionId),
        candidateAddress: candidate.candidateAddress,
        regNumber: candidate.regNumber,
        approved: candidate.approved,
        voteCount: Number(candidate.voteCount),
      };
    } catch (error) {
      console.error("Error fetching candidate:", error);
      throw error;
    }
  }

  async getTotalVotes() {
    try {
      const total = await this.contract.getTotalVotes();
      return Number(total);
    } catch (error) {
      console.error("Error fetching total votes:", error);
      return 0;
    }
  }

  async getPositionCount() {
    try {
      const count = await this.contract.positionCount();
      return Number(count);
    } catch (error) {
      console.error("Error fetching position count:", error);
      return 0;
    }
  }

  async getCandidateCount() {
    try {
      const count = await this.contract.candidateCount();
      return Number(count);
    } catch (error) {
      console.error("Error fetching candidate count:", error);
      return 0;
    }
  }

  async isVoterRegistered(voterAddress) {
    try {
      return await this.contract.isVoterRegistered(voterAddress);
    } catch (error) {
      console.error("Error checking voter registration:", error);
      return false;
    }
  }

  async getAllResults() {
    try {
      const positionCount = await this.getPositionCount();
      const allResults = [];
      for (let posId = 1; posId <= positionCount; posId++) {
        const results = await this.getPositionResults(posId);
        allResults.push({ positionId: posId, results });
      }
      return allResults;
    } catch (error) {
      console.error("Error fetching all results:", error);
      throw error;
    }
  }
}

module.exports = new BlockchainReaderService();
