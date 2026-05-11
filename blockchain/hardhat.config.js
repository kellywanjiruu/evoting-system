import "@nomicfoundation/hardhat-ethers";

export default {
  solidity: {
    version: "0.8.19",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  networks: {
    hardhat: {
      chainId: 1337
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 1337
    },
    sepolia: {
      url: "https://eth-sepolia.g.alchemy.com/v2/rmbBpsia5jukVbVF7yywT",
      accounts: ["d28991ae20b1c9d87c2669265d5a5dfa9d7b7733a7e05c4aca3218a082f5b3a7"]
    }
  }
};