// blockchain/scripts/vote-directly.js
// This script allows voting WITHOUT MetaMask - perfect for offline presentations!

import hre from "hardhat";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  console.log("🗳️  Direct Voting Script (No MetaMask Required)");
  console.log("=".repeat(60));
  console.log("");

  // Read contract address from deployment
  const deploymentData = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../deployments/VotingSystem.json"),
      "utf8",
    ),
  );
  const CONTRACT_ADDRESS = deploymentData.address;

  // Load contract ABI
  const artifact = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../deployments/VotingSystem-ABI.json"),
      "utf8",
    ),
  );

  // Get test accounts
  const [admin, voter1, voter2, voter3] = await hre.ethers.getSigners();

  console.log("📍 Contract Address:", CONTRACT_ADDRESS);
  console.log("👤 Voting as:", voter1.address);
  console.log("");

  // Connect to contract
  const contract = new hre.ethers.Contract(
    CONTRACT_ADDRESS,
    artifact,
    voter1, // voter1 will cast the vote
  );

  // ============================================
  // INTERACTIVE VOTING
  // ============================================

  console.log("📊 AVAILABLE POSITIONS:");
  console.log("1. President");
  console.log("2. Vice President");
  console.log("3. Secretary General");
  console.log("4. Treasurer");
  console.log("5. Academic Representative");
  console.log("6. Accommodation & Welfare Representative");
  console.log("7. Sports & Entertainment Representative");
  console.log("");

  // For demonstration, let's vote for multiple positions
  const votesToCast = [
    { position: 1, candidate: 1, positionName: "President" },
    { position: 2, candidate: 3, positionName: "Vice President" },
    { position: 3, candidate: 5, positionName: "Secretary General" },
  ];

  for (const vote of votesToCast) {
    console.log(`🗳️  Casting vote for ${vote.positionName}...`);

    try {
      // Check if already voted
      const hasVoted = await contract.hasVotedForPosition(
        voter1.address,
        vote.position,
      );

      if (hasVoted) {
        console.log(`   ⚠️  Already voted for ${vote.positionName}`);
        console.log("");
        continue;
      }

      // Cast vote
      const tx = await contract.castVote(vote.candidate, vote.position);
      console.log(`   📤 Transaction sent: ${tx.hash}`);

      // Wait for confirmation
      const receipt = await tx.wait();
      console.log(`   ✅ Vote recorded in block #${receipt.blockNumber}`);
      console.log(`   ⛽ Gas used: ${receipt.gasUsed.toString()}`);

      // Get updated vote count
      const candidate = await contract.candidates(vote.candidate);
      console.log(`   📊 Candidate now has ${candidate.voteCount} vote(s)`);
      console.log("");
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}`);
      console.log("");
    }
  }

  // ============================================
  // DISPLAY RESULTS
  // ============================================

  console.log("=".repeat(60));
  console.log("📊 CURRENT RESULTS");
  console.log("=".repeat(60));
  console.log("");

  for (let posId = 1; posId <= 3; posId++) {
    const position = await contract.positions(posId);
    console.log(`${posId}. ${position.name}`);

    const [candidateIds, voteCounts] = await contract.getPositionResults(posId);

    for (let i = 0; i < candidateIds.length; i++) {
      const cand = await contract.candidates(candidateIds[i]);
      console.log(`   - ${cand.regNumber}: ${voteCounts[i]} vote(s)`);
    }
    console.log("");
  }

  // ============================================
  // VOTER STATUS
  // ============================================

  console.log("=".repeat(60));
  console.log("👤 VOTER STATUS");
  console.log("=".repeat(60));
  console.log("");
  console.log(`Address: ${voter1.address}`);
  console.log("");

  for (let posId = 1; posId <= 7; posId++) {
    const hasVoted = await contract.hasVotedForPosition(voter1.address, posId);
    const position = await contract.positions(posId);
    const status = hasVoted ? "✅ Voted" : "⏳ Pending";
    console.log(`${posId}. ${position.name}: ${status}`);
  }

  console.log("");
  console.log("=".repeat(60));
  console.log("✅ VOTING COMPLETE!");
  console.log("=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Error:", error);
    process.exit(1);
  });
