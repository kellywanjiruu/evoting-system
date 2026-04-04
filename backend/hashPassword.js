// hashPassword.js
const bcrypt = require("bcryptjs");

const voterPassword = "voter123";
const adminPassword = "admin123";

const voterHash = bcrypt.hashSync(voterPassword, 10);
const adminHash = bcrypt.hashSync(adminPassword, 10);

console.log("=== COPY THESE HASHES ===\n");
console.log("Voter Password: voter123");
console.log("Voter Hash:", voterHash);
console.log("\nAdmin Password: admin123");
console.log("Admin Hash:", adminHash);
