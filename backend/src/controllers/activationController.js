// src/controllers/activationController.js

const { query } = require("../config/database");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const checkAdmissionNumber = async (req, res, next) => {
  try {
    const { reg_number } = req.body;

    if (!reg_number) {
      return res.status(400).json({
        success: false,
        message: "Admission number is required",
      });
    }

    const userQuery = `
      SELECT 
        u.id,
        u.reg_number,
        u.status,
        s.name as school,
        d.name as department
      FROM users u
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.reg_number = $1 AND u.role = 'voter'
    `;

    const result = await query(userQuery, [reg_number]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Admission number not found. Please contact the admin.",
      });
    }

    const user = result.rows[0];

    if (user.status === "active") {
      return res.status(400).json({
        success: false,
        message: "Account already activated. Please use the login page.",
        alreadyActivated: true,
      });
    }

    res.status(200).json({
      success: true,
      message: "Account found! Please set your password.",
      user: {
        reg_number: user.reg_number,
        school: user.school,
        department: user.department,
      },
      canActivate: true,
    });
  } catch (error) {
    next(error);
  }
};

const activateAccount = async (req, res, next) => {
  try {
    const { reg_number, password, confirm_password } = req.body;

    if (!reg_number || !password || !confirm_password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    if (password !== confirm_password) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const checkQuery = `
      SELECT id, status FROM users
      WHERE reg_number = $1 AND role = 'voter'
    `;
    const checkResult = await query(checkQuery, [reg_number]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Admission number not found",
      });
    }

    const user = checkResult.rows[0];

    if (user.status === "active") {
      return res.status(400).json({
        success: false,
        message: "Account already activated",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const updateQuery = `
      UPDATE users
      SET
        password_hash = $1,
        status = 'active',
        activated_at = NOW()
      WHERE id = $2
      RETURNING id, reg_number, role, status
    `;

    const updateResult = await query(updateQuery, [password_hash, user.id]);
    const activatedUser = updateResult.rows[0];

    const token = jwt.sign(
      {
        id: activatedUser.id,
        reg_number: activatedUser.reg_number,
        role: activatedUser.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    const userDetailsQuery = `
      SELECT 
        u.id,
        u.reg_number,
        u.role,
        u.status,
        u.blockchain_address,
        s.name as school,
        d.name as department,
        u.course
      FROM users u
      LEFT JOIN schools s ON u.school_id = s.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.id = $1
    `;

    const userDetails = await query(userDetailsQuery, [activatedUser.id]);

    res.status(200).json({
      success: true,
      message: "Account activated successfully! You are now logged in.",
      token,
      user: userDetails.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  checkAdmissionNumber,
  activateAccount,
};
