import hre from "hardhat";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Destructure ethers from hre
const { ethers } = hre;

async function main() {
  console.log("🚀 Deploying VotingSystem Smart Contract...\n");

  // Get deployer account
  const [deployer] = await ethers.getSigners();
  console.log("📍 Deploying with account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("💰 Account balance:", ethers.formatEther(balance), "ETH");
  console.log("");

  // Deploy contract
  console.log("📝 Deploying VotingSystem contract...");
  const VotingSystem = await ethers.getContractFactory("VotingSystem");
  const votingSystem = await VotingSystem.deploy();

  await votingSystem.waitForDeployment();

  const contractAddress = await votingSystem.getAddress();

  console.log("✅ VotingSystem deployed successfully!");
  console.log("📍 Contract Address:", contractAddress);
  console.log("");

  // Save contract address and ABI
  const contractData = {
    address: contractAddress,
    deployer: deployer.address,
    network: hre.network.name,
    deployedAt: new Date().toISOString(),
  };

  // Save to file
  const deploymentPath = path.join(__dirname, "../deployments");
  if (!fs.existsSync(deploymentPath)) {
    fs.mkdirSync(deploymentPath, { recursive: true });
  }

  fs.writeFileSync(
    path.join(deploymentPath, "VotingSystem.json"),
    JSON.stringify(contractData, null, 2),
  );

  // Save ABI
  const artifact = await hre.artifacts.readArtifact("VotingSystem");
  fs.writeFileSync(
    path.join(deploymentPath, "VotingSystem-ABI.json"),
    JSON.stringify(artifact.abi, null, 2),
  );

  console.log("💾 Contract data saved to deployments/");
  console.log("");

  // Display important info
  console.log("=".repeat(60));
  console.log("IMPORTANT: Copy these values to your configuration");
  console.log("=".repeat(60));
  console.log("");
  console.log("1. Backend .env file:");
  console.log(`   CONTRACT_ADDRESS=${contractAddress}`);
  console.log("");
  console.log("2. Frontend config.js:");
  console.log(`   contract: {`);
  console.log(`     address: '${contractAddress}',`);
  console.log(
    `     abi: [...]  // Copy from deployments/VotingSystem-ABI.json`,
  );
  console.log(`   }`);
  console.log("");
  console.log("=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
