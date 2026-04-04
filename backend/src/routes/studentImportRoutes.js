// src/routes/studentImportRoutes.js

const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const { verifyToken, isAdmin } = require("../middleware/auth");
const {
  importStudents,
  getImportHistory,
} = require("../controllers/studentImportController");

// Configure multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "students-" + uniqueSuffix + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype === "text/csv" || file.originalname.endsWith(".csv")) {
    cb(null, true);
  } else {
    cb(new Error("Only CSV files are allowed"), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Admin routes
router.post(
  "/import",
  verifyToken,
  isAdmin,
  upload.single("file"),
  importStudents,
);
router.get("/history", verifyToken, isAdmin, getImportHistory);

module.exports = router;
