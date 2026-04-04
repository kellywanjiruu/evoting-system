/* ============================================
   AUTHENTICATION ROUTES
   ============================================ */

const express = require("express");
const router = express.Router();
const { validateLogin } = require("../middleware/validation");
const { login } = require("../controllers/authController");

/**
 * POST /api/auth/login
 * User login - Returns JWT token
 */
router.post("/login", validateLogin, login);

module.exports = router;
