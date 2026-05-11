import hre from "hardhat";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const { ethers } = hre;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CONTRACT_ADDRESS = "0x11a7a79e7809a8b5a2774895ec1497ff3deb806a";

async function main() {
  console.log("🚀 Resuming Setup for Contract:", CONTRACT_ADDRESS);

  const signers = await ethers.getSigners();
  const contract = await ethers.getContractAt("VotingSystem", CONTRACT_ADDRESS);

  // 1. Open Election
  try {
    console.log("📝 Checking/Opening Election...");
    const startTime = Math.floor(Date.now() / 1000) - 3600; 
    const endTime = Math.floor(Date.now() / 1000) + 86400 * 30; 
    
    // Explicitly set high gas price to bypass network congestion
    const feeData = await ethers.provider.getFeeData();
    const turboGasPrice = feeData.gasPrice * 2n; // Double the current gas price
    
    const tx = await contract.createElection("MUT 2026", "Student Election", startTime, endTime, { 
      gasLimit: 1000000,
      gasPrice: turboGasPrice
    });
    console.log("📡 Election creation transaction sent (TURBO)...");
    await tx.wait();
    
    const tx2 = await contract.activateElection({ 
      gasLimit: 500000,
      gasPrice: turboGasPrice
    });
    await tx2.wait();
    console.log("✅ Election Active");
  } catch (e) {
    console.log("ℹ️ Election might already be created/active, skipping to positions...");
  }

  const feeData = await ethers.provider.getFeeData();
  const turboGasPrice = feeData.gasPrice * 2n;

  // 2. Add Positions
  const positions = ["President", "Vice President", "Secretary General", "Treasurer", "Academic Representative", "Accommodation & Welfare", "Sports & Entertainment"];
  for (const pos of positions) {
    try {
      await (await contract.addPosition(pos, pos + " Description", { 
        gasLimit: 500000,
        gasPrice: turboGasPrice
      })).wait();
      process.stdout.write(".");
    } catch (e) {
      process.stdout.write("x");
    }
  }
  console.log("\n✅ Positions Processed");

  // 3. Add Candidates
  const candsConfigPath = path.join(__dirname, "../..", "candidates-config.json");
  const candidatesData = JSON.parse(fs.readFileSync(candsConfigPath, "utf8"));
  console.log(`📝 Adding ${candidatesData.length} candidates...`);

  for (const cand of candidatesData) {
    try {
      const dummyAddress = ethers.Wallet.createRandom().address;
      await (await contract.addCandidate(cand.positionId, dummyAddress, cand.regNumber, { 
        gasLimit: 500000,
        gasPrice: turboGasPrice
      })).wait();
      process.stdout.write(".");
    } catch (e) {
      process.stdout.write("f");
    }
  }
  console.log("\n🚀 SETUP COMPLETE! Your blockchain is now fully configured.");
}

main().catch(console.error);
