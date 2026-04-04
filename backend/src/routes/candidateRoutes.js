// src/routes/candidateRoutes.js

const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/auth");
const {
  getAllCandidates,
  getCandidateById,
  getCandidatesByPosition,
} = require("../controllers/candidateController");

router.use(verifyToken);

router.get("/", getAllCandidates);
router.get("/:id", getCandidateById);
router.get("/position/:positionId", getCandidatesByPosition);

module.exports = router;
