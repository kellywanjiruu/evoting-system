// src/controllers/authController.js

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { query } = require("../config/database");
require("dotenv").config();

/**
 * LOGIN CONTROLLER
 * Authenticates user with reg_number and password
 */
const login = async (req, res, next) => {
  try {
    const { reg_number, password } = req.body;

    // Validate input
    if (!reg_number || !password) {
      return res.status(400).json({
        success: false,
        message: "Registration number and password are required",
      });
    }

    // Find user in database with school and department info
    const userQuery = `
      SELECT 
        u.id,
        u.reg_number,
        u.password_hash,
        u.role,
        u.school_id,
        u.department_id,
        s.name as school_name,
        d.name as department_name
      FROM users u
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.reg_number = $1
    `;

    const result = await query(userQuery, [reg_number]);

    // Check if user exists
    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid registration number or password",
      });
    }

    const user = result.rows[0];

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid registration number or password",
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        id: user.id,
        reg_number: user.reg_number,
        role: user.role,
        school_id: user.school_id,
        department_id: user.department_id,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    // Send response
    res.status(200).json({
      success: true,
      message: "Login successful",
      token: token,
      user: {
        id: user.id,
        reg_number: user.reg_number,
        role: user.role,
        school: user.school_name,
        department: user.department_name,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
};
