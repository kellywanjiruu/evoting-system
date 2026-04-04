import hre from "hardhat";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Destructure ethers from hre
const { ethers } = hre;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  console.log("🚀 Setting up Blockchain Election State...\n");

  // Load deployed address
  const deploymentPath = path.join(__dirname, "../deployments/VotingSystem.json");
  const contractData = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
  const contractAddress = contractData.address;

  // Get deployer account and others
  const signers = await ethers.getSigners();
  const deployer = signers[0];

  const VotingSystem = await ethers.getContractFactory("VotingSystem");
  const contract = VotingSystem.attach(contractAddress);

  console.log("📍 Connected to contract at:", contractAddress);

  // 1. Create and Activate Election
  console.log("📝 Creating Election...");
  try {
    const startTime = Math.floor(Date.now() / 1000) - 3600; // Started 1 hour ago
    const endTime = Math.floor(Date.now() / 1000) + 86400 * 30; // Ends in 30 days
    await (await contract.createElection("MUT 2026", "Student Election", startTime, endTime)).wait();
    await (await contract.activateElection()).wait();
    console.log("✅ Election Created & Activated.");
  } catch (e) {
    console.log("⚠️ Election might already be active:", e.message);
  }

  // 2. Add Positions (Exactly 7 to match DB)
  console.log("📝 Adding Positions...");
  const positions = [
    "President", "Vice President", "Secretary General", "Treasurer", 
    "Academic Representative", "Accommodation & Welfare", "Sports & Entertainment"
  ];
  for (let i = 0; i < positions.length; i++) {
    try {
      await (await contract.addPosition(positions[i], positions[i] + " Description")).wait();
      console.log(`✅ Added Position ${i + 1}: ${positions[i]}`);
    } catch (e) {
      console.log(`⚠️ Problem adding position ${i + 1}:`, e.message);
    }
  }

  // 3. Register All Test Accounts as Voters
  console.log("📝 Registering Test Voters...");
  try {
    const voterAddresses = signers.map(s => s.address);
    await (await contract.registerVotersBatch(voterAddresses)).wait();
    console.log(`✅ Registered ${voterAddresses.length} voters on the blockchain.`);
  } catch (e) {
    console.log("⚠️ Problem registering voters:", e.message);
  }

  // 4. Add 3 Dummy Candidates
  // position_id=1 (President), candidates 1, 2, 3
  console.log("📝 Adding dummy candidates to blockchain...");
  try {
    await (await contract.addCandidate(1, signers[1].address, "MUT/01/2021/0001")).wait();
    await (await contract.addCandidate(1, signers[2].address, "MUT/01/2021/0002")).wait();
    await (await contract.addCandidate(2, signers[3].address, "MUT/01/2021/0003")).wait();
    console.log("✅ 3 Candidates added (2 for President, 1 for VP)");
  } catch (e) {
    console.log("⚠️ Candidates might already exist:", e.message);
  }

  console.log("\n✅ BLOCKCHAIN SETUP COMPLETE!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Setup failed:", error);
    process.exit(1);
  });
