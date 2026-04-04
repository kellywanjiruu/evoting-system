// src/server.js

require("dotenv").config();
const app = require("./app");
const { pool } = require("./config/database");
const blockchainReaderService = require("./services/blockchainReaderService");

const PORT = process.env.PORT || 5000;

// Start server
const server = app.listen(PORT, async () => {
  console.log("🚀 Server running on port", PORT);
  console.log("📍 Environment:", process.env.NODE_ENV || "development");
  console.log("🔗 Health check: http://localhost:" + PORT + "/health");
  console.log("🔐 Auth endpoint: http://localhost:" + PORT + "/api/auth/login");
  console.log("");

  // Test database connection
  try {
    await pool.query("SELECT NOW()");
    console.log("✅ Connected to PostgreSQL database");
  } catch (error) {
    console.error("❌ Database connection failed:", error.message);
  }

  // Initialize blockchain reader service
  try {
    await blockchainReaderService.initialize();
  } catch (error) {
    console.error("❌ Blockchain reader initialization failed:", error.message);
  }
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("SIGTERM received, shutting down gracefully");
  server.close(() => {
    console.log("Process terminated");
  });
});
