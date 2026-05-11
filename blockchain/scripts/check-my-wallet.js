import hre from "hardhat";
const { ethers } = hre;

async function main() {
  const config = (await import("../hardhat.config.js")).default;
  const privateKey = config.networks.sepolia.accounts[0];
  
  if (privateKey.includes("PASTE_YOUR")) {
    console.log("❌ You haven't pasted any key yet! It still says 'PASTE_YOUR_...'");
    return;
  }

  try {
    const wallet = new ethers.Wallet(privateKey, ethers.provider);
    const balance = await ethers.provider.getBalance(wallet.address);
    const balanceEth = ethers.formatEther(balance);
    
    console.log("\n--------------------------------------------------");
    console.log("RESULT OF YOUR PRIVATE KEY:");
    console.log("Address found: " + wallet.address);
    console.log("Sepolia Balance: " + balanceEth + " ETH");
    console.log("--------------------------------------------------");
    
    if (wallet.address.toLowerCase() === "0x70997970C51812dc3A010C7d01b50e0d17dc79C8".toLowerCase()) {
      console.log("❌ WARNING: This is the FAKE TUTORIAL address.");
      console.log("This wallet has 0 ETH. You CANNOT use this key.");
    } else if (wallet.address.toLowerCase().startsWith("0xC990b".toLowerCase())) {
      console.log("✅ SUCCESS! This matches your money!");
      console.log("You can now run: npx hardhat run scripts/redeploy-and-setup.js --network sepolia");
    } else {
      console.log("⚠️ This is a real key, but it doesn't match your Account 3.");
      console.log("Check if this account has any ETH on Sepolia.");
    }
  } catch (e) {
    console.log("❌ Error: The key you pasted is not a valid private key.");
  }
}

main();
