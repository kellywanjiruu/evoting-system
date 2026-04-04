import hre from "hardhat";
import fs from "fs";
import path from "path";
// omitted node-fetch

const { ethers } = hre;

async function main() {
    console.log("🚀 Testing the Vote Flow as MUT/01/2021/0004");

    // 1. Get Wallet
    const signers = await ethers.getSigners();
    const voterWallet = signers[4]; // arbitrary test account registered on blockchain
    console.log(`📍 Using Voter Account Address: ${voterWallet.address}`);

    // 2. Load Contract
    const contractData = { address: "0x9A676e781A523b5d0C0e43731313A708CB607508" };
    const VotingSystem = await ethers.getContractFactory("VotingSystem");
    const contract = VotingSystem.attach(contractData.address).connect(voterWallet);
    console.log(`📍 Connected to Contract: ${contractData.address}`);

    // 3. Login to Backend
    console.log("🔐 Logging in to Backend...");
    const loginRes = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            reg_number: "MUT/01/2021/0004",
            password: "voter123"
        })
    });
    
    if (!loginRes.ok) throw new Error("Failed to log in to backend: " + await loginRes.text());
    const loginData = await loginRes.json();
    const token = loginData.token;
    console.log(`✅ Logged in successfully! Received Token.`);

    // 4. Test Voting for ALL 7 Positions
    // In our seed script, candidates are IDs 1 to 14.
    // Pos 1 -> Cand 1, 2
    // Pos 2 -> Cand 3, 4
    // Pos 3 -> Cand 5, 6
    // Pos 4 -> Cand 7, 8
    // Pos 5 -> Cand 9, 10
    // Pos 6 -> Cand 11, 12
    // Pos 7 -> Cand 13, 14

    for (let posId = 1; posId <= 7; posId++) {
        const candId = (posId * 2) - 1; // Picking the first candidate for each position
        console.log(`\n🗳️ Casting vote for Position ${posId} (Candidate ${candId})...`);
        try {
            const tx = await contract.castVote(candId, posId);
            const receipt = await tx.wait();
            
            const mirrorRes = await fetch("http://localhost:5000/api/votes/record", {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    candidate_id: candId,
                    position_id: posId,
                    tx_hash: receipt.transactionHash || tx.hash
                })
            });
            const mirrorData = await mirrorRes.json();
            if (mirrorRes.ok && mirrorData.success) {
                console.log(`✅ Position ${posId} vote successful & mirrored!`);
            } else {
                console.error(`❌ Position ${posId} DB Mirror failed:`, mirrorData.message);
            }
        } catch (e) {
            console.error(`❌ Position ${posId} Blockchain failure:`, e.reason || e.message);
        }
    }
}

main().catch(console.error).then(() => process.exit(0));
