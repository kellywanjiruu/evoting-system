import hre from "hardhat";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read contract address from deployment file (auto-updates!)
const deploymentData = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "../deployments/VotingSystem.json"),
    "utf8"
  )
);
const CONTRACT_ADDRESS = deploymentData.address;

async function main() {
  console.log("🎯 Setting up MUT E-Voting System...\n");

  // Get signers
  const [admin, voter1, voter2, voter3] = await hre.ethers.getSigners();
  console.log("👤 Admin account:", admin.address);
  console.log("👥 Test voters:", voter1.address, voter2.address, voter3.address);
  console.log("");

  // Load contract
  const artifact = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../deployments/VotingSystem-ABI.json"),
      "utf8"
    )
  );
  
  const contract = new hre.ethers.Contract(
    CONTRACT_ADDRESS,
    artifact,
    admin
  );

  console.log("📝 Contract loaded at:", CONTRACT_ADDRESS);
  console.log("");

  // ============================================
  // 1. CREATE ELECTION
  // ============================================
  console.log("📅 Creating election...");
  
  const startTime = Math.floor(new Date("2026-03-07T08:00:00Z").getTime() / 1000);
  const endTime = Math.floor(new Date("2026-04-30T18:00:00Z").getTime() / 1000);
  
  const tx1 = await contract.createElection(
    "MUT Student Leadership Elections 2026",
    "Annual student leadership elections for Murang'a University of Technology",
    startTime,
    endTime
  );
  await tx1.wait();
  console.log("✅ Election created");
  console.log(`   Start: ${new Date(startTime * 1000).toISOString()}`);
  console.log(`   End: ${new Date(endTime * 1000).toISOString()}`);
  console.log("");

  // Activate election
  console.log("🔓 Activating election...");
  const tx2 = await contract.activateElection();
  await tx2.wait();
  console.log("✅ Election activated");
  console.log("");

  // ============================================
  // 2. ADD POSITIONS (7 Core Positions)
  // ============================================
  console.log("📊 Adding 7 core positions...");
  
  const positions = [
    { name: "President", desc: "Student Union President - Chief Executive Officer of the Student Union" },
    { name: "Vice President", desc: "Student Union Vice President - Deputizes the President" },
    { name: "Secretary General", desc: "Student Union Secretary General - Records and Communications" },
    { name: "Treasurer", desc: "Student Union Treasurer - Financial Management and Accountability" },
    { name: "Academic Representative", desc: "Academic Affairs Representative - Student Academic Welfare" },
    { name: "Accommodation & Welfare Representative", desc: "Student Accommodation and Welfare Representative" },
    { name: "Sports & Entertainment Representative", desc: "Sports and Entertainment Affairs Representative" }
  ];

  for (let i = 0; i < positions.length; i++) {
    const tx = await contract.addPosition(positions[i].name, positions[i].desc);
    await tx.wait();
    console.log(`✅ Position ${i + 1}: ${positions[i].name}`);
  }
  console.log("");

  // ============================================
  // 3. ADD CANDIDATES (2 per position = 14 total)
  // ============================================
  console.log("👥 Adding 14 candidates (2 per position)...");

  // Get test accounts for candidates (start from account 4)
  const accounts = await hre.ethers.getSigners();
  let candidateIndex = 0;

  for (let posId = 1; posId <= 7; posId++) {
    // Candidate 1 for this position
    const candidate1 = accounts[candidateIndex + 4]; // Start from account 4 (after admin and 3 voters)
    const regNum1 = `MUT/01/2020/01${candidateIndex.toString().padStart(2, '0')}`;
    const tx3 = await contract.addCandidate(
      posId,
      candidate1.address,
      regNum1
    );
    await tx3.wait();
    console.log(`✅ Candidate ${candidateIndex + 1}: ${regNum1} for ${positions[posId - 1].name}`);
    candidateIndex++;

    // Candidate 2 for this position
    const candidate2 = accounts[candidateIndex + 4];
    const regNum2 = `MUT/01/2020/01${candidateIndex.toString().padStart(2, '0')}`;
    const tx4 = await contract.addCandidate(
      posId,
      candidate2.address,
      regNum2
    );
    await tx4.wait();
    console.log(`✅ Candidate ${candidateIndex + 1}: ${regNum2} for ${positions[posId - 1].name}`);
    candidateIndex++;
  }
  console.log("");

  // ============================================
  // 4. REGISTER TEST VOTERS
  // ============================================
  console.log("🎫 Registering test voters...");
  
  const testVoters = [voter1.address, voter2.address, voter3.address];
  const tx5 = await contract.registerVotersBatch(testVoters);
  await tx5.wait();
  
  console.log(`✅ Registered ${testVoters.length} test voters:`);
  console.log(`   Voter 1: ${voter1.address}`);
  console.log(`   Voter 2: ${voter2.address}`);
  console.log(`   Voter 3: ${voter3.address}`);
  console.log("");

  // ============================================
  // 5. VERIFY SETUP
  // ============================================
  console.log("🔍 Verifying setup...");
  
  const electionDetails = await contract.getElectionDetails();
  console.log("📅 Election:", electionDetails[0]); // title
  console.log("   Active:", electionDetails[4]); // isActive
  console.log("   Open:", electionDetails[5]); // isOpen
  
  const posCount = await contract.positionCount();
  console.log("📊 Positions:", posCount.toString());
  
  const candCount = await contract.candidateCount();
  console.log("👥 Candidates:", candCount.toString());
  
  const isVoterReg = await contract.isVoterRegistered(voter1.address);
  console.log("🎫 Test voter 1 registered:", isVoterReg);
  console.log("");

  // ============================================
  // 6. TEST VOTE
  // ============================================
  console.log("🗳️  Testing vote functionality...");
  
  // voter1 votes for candidate 1 (President position)
  const voterContract = contract.connect(voter1);
  const tx6 = await voterContract.castVote(1, 1); // candidateId=1, positionId=1
  const receipt = await tx6.wait();
  
  console.log("✅ Test vote cast successfully!");
  console.log("   Voter:", voter1.address);
  console.log("   Position: President (ID: 1)");
  console.log("   Candidate: MUT/01/2020/0100 (ID: 1)");
  console.log("   Transaction:", receipt.hash);
  console.log("   Block:", receipt.blockNumber);
  
  // Check if voter has voted
  const hasVoted = await contract.hasVotedForPosition(voter1.address, 1);
  console.log("   Voter marked as voted:", hasVoted);
  
  // Check vote count
  const candidate1 = await contract.candidates(1);
  console.log("   Candidate vote count:", candidate1.voteCount.toString());
  console.log("");

  // ============================================
  // 7. GET RESULTS FOR PRESIDENT
  // ============================================
  console.log("📊 Getting results for President position...");
  
  const [candidateIds, voteCounts] = await contract.getPositionResults(1);
  console.log("   Results:");
  for (let i = 0; i < candidateIds.length; i++) {
    const cand = await contract.candidates(candidateIds[i]);
    console.log(`   - ${cand.regNumber}: ${voteCounts[i]} vote(s)`);
  }
  console.log("");

  // ============================================
  // SUMMARY
  // ============================================
  console.log("=".repeat(60));
  console.log("✅ MUT E-VOTING SYSTEM SETUP COMPLETE!");
  console.log("=".repeat(60));
  console.log("");
  console.log("📍 Contract Address:", CONTRACT_ADDRESS);
  console.log("📊 Positions: 7 (Core Student Leadership)");
  console.log("👥 Candidates: 14 (2 per position)");
  console.log("🎫 Test Voters: 3 registered");
  console.log("🗳️  Test Votes: 1 cast successfully");
  console.log("");
  console.log("📋 Position List:");
  for (let i = 0; i < positions.length; i++) {
    console.log(`   ${i + 1}. ${positions[i].name}`);
  }
  console.log("");
  console.log("🎯 Next Steps:");
  console.log("1. ✅ Smart contract deployed and configured");
  console.log("2. 🔄 Update backend to use blockchain");
  console.log("3. 🔄 Build frontend MetaMask integration");
  console.log("4. 🔄 Add party/team management");
  console.log("5. 🔄 Add PDF report generation");
  console.log("");
  console.log("💾 SAVE THESE IMPORTANT VALUES:");
  console.log("");
  console.log("Contract Address (for backend .env):");
  console.log(`   CONTRACT_ADDRESS=${CONTRACT_ADDRESS}`);
  console.log("");
  console.log("Admin Wallet:");
  console.log(`   Address: ${admin.address}`);
  console.log(`   Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`);
  console.log("");
  console.log("Test Voter Wallets (for MetaMask testing):");
  console.log(`   Voter 1: ${voter1.address}`);
  console.log(`   Voter 2: ${voter2.address}`);
  console.log(`   Voter 3: ${voter3.address}`);
  console.log("");
  console.log("=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Setup failed:", error);
    process.exit(1);
  });