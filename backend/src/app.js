// src/app.js

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const helmet = require("helmet");
const morgan = require("morgan");

// Import routes
const authRoutes = require("./routes/authRoutes");
const activationRoutes = require("./routes/activationRoutes");
const userRoutes = require("./routes/userRoutes");
const positionRoutes = require("./routes/positionRoutes");
const candidateRoutes = require("./routes/candidateRoutes");
const teamRoutes = require("./routes/teamRoutes");
const voteRoutes = require("./routes/voteRoutes");
const blockchainRoutes = require("./routes/blockchainRoutes");
const electionRoutes = require("./routes/electionRoutes");
const adminRoutes = require("./routes/adminRoutes");
const studentImportRoutes = require("./routes/studentImportRoutes");
const adminCandidateRoutes = require("./routes/adminCandidateRoutes");
const candidateManagementRoutes = require("./routes/candidateManagementRoutes");

// Import middleware
const errorHandler = require("./middleware/errorHandler");

// Load environment variables
dotenv.config();

// Initialize express app
const app = express();

// Security headers
app.use(helmet({ contentSecurityPolicy: false }));

// Request logging
if (process.env.NODE_ENV !== "production") {
  app.use(morgan("dev"));
}

// CORS configuration
app.use(
  cors({
    origin: function (origin, callback) {
      // Allow any origin for local testing
      callback(null, origin || true);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// Body parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files (for uploads)
app.use("/uploads", express.static("uploads"));

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "MUT E-Voting Backend is running",
    timestamp: new Date().toISOString(),
  });
});

// ============================================
// API ROUTES
// ============================================

// Authentication
app.use("/api/auth", authRoutes);
app.use("/api/activation", activationRoutes);

// Data routes
app.use("/api/users", userRoutes);
app.use("/api/positions", positionRoutes);
app.use("/api/candidates", candidateRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/votes", voteRoutes);
app.use("/api/blockchain", blockchainRoutes);
app.use("/api/elections", electionRoutes);

// Admin routes - each with specific path
app.use("/api/admin", adminRoutes);
app.use("/api/admin", adminCandidateRoutes);
// app.use("/api/admin/candidate-management", candidateManagementRoutes);
app.use("/api/admin/students", studentImportRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
    path: req.originalUrl,
  });
});

// Error handling middleware
app.use(errorHandler);

module.exports = app;
