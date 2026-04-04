// js/config.js

const isLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";

const CONFIG = {
  api: {
    baseURL: isLocal ? "http://localhost:5000" : "https://evoting-backend-kellywanjiruu.onrender.com", 
  },
  blockchain: {
    // These should stay local if testing locally, or change to Sepolia/Holesky for live
    contractAddress: isLocal ? "0x9A676e781A523b5d0C0e43731313A708CB607508" : "YOUR_SEPOLIA_CONTRACT_ADDRESS",
    rpcUrl: isLocal ? "http://127.0.0.1:8545" : "https://eth-sepolia.g.alchemy.com/v2/YOUR_ALCHEMY_KEY",
    chainId: isLocal ? 1337 : 11155111,
  },
  storage: {
    tokenKey: "mut_evoting_token",
    userKey: "mut_evoting_user",
    walletKey: "mut_evoting_wallet",
  },
  election: {
    positions: [
      { id: 1, name: "President" },
      { id: 2, name: "Vice President" },
      { id: 3, name: "Secretary General" },
      { id: 4, name: "Treasurer" },
      { id: 5, name: "Academic Representative" },
      { id: 6, name: "Accommodation & Welfare" },
      { id: 7, name: "Sports & Entertainment" },
    ],
  },
};
