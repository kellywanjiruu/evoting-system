// src/controllers/studentImportController.js

const { query } = require("../config/database");
const csv = require("csv-parser");
const fs = require("fs");

const importStudents = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    const students = [];
    const errors = [];
    let lineNumber = 1;

    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(csv())
        .on("data", (row) => {
          lineNumber++;
          students.push({ ...row, lineNumber });
        })
        .on("end", resolve)
        .on("error", reject);
    });

    console.log(`📊 Parsed ${students.length} students from CSV`);

    let successCount = 0;
    let failCount = 0;

    for (const student of students) {
      try {
        const {
          reg_number,
          name,
          email,
          school_code,
          department_name,
          course,
          year_of_admission,
        } = student;

        if (!reg_number || !name || !school_code || !department_name) {
          errors.push({
            line: student.lineNumber,
            error: "Missing required fields",
            data: student,
          });
          failCount++;
          continue;
        }

        const schoolQuery = `SELECT id FROM schools WHERE code = $1`;
        const schoolResult = await query(schoolQuery, [school_code]);

        if (schoolResult.rows.length === 0) {
          errors.push({
            line: student.lineNumber,
            error: `School code '${school_code}' not found`,
            data: student,
          });
          failCount++;
          continue;
        }

        const school_id = schoolResult.rows[0].id;

        const deptQuery = `SELECT id FROM departments WHERE name ILIKE $1 AND school_id = $2`;
        const deptResult = await query(deptQuery, [department_name, school_id]);

        if (deptResult.rows.length === 0) {
          errors.push({
            line: student.lineNumber,
            error: `Department '${department_name}' not found in school`,
            data: student,
          });
          failCount++;
          continue;
        }

        const department_id = deptResult.rows[0].id;

        const existsQuery = `SELECT id FROM users WHERE reg_number = $1`;
        const existsResult = await query(existsQuery, [reg_number]);

        if (existsResult.rows.length > 0) {
          errors.push({
            line: student.lineNumber,
            error: `Student '${reg_number}' already exists`,
            data: student,
          });
          failCount++;
          continue;
        }

        const insertQuery = `
          INSERT INTO users (reg_number, school_id, department_id, course, role, status, password_hash)
          VALUES ($1, $2, $3, $4, 'voter', 'inactive', NULL)
          RETURNING id
        `;

        await query(insertQuery, [
          reg_number,
          school_id,
          department_id,
          course || null,
        ]);

        successCount++;
      } catch (err) {
        errors.push({
          line: student.lineNumber,
          error: err.message,
          data: student,
        });
        failCount++;
      }
    }

    const logQuery = `
      INSERT INTO student_imports (imported_by, file_name, total_students, successful_imports, failed_imports)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id
    `;

    await query(logQuery, [
      req.user.id,
      req.file.originalname,
      students.length,
      successCount,
      failCount,
    ]);

    fs.unlinkSync(req.file.path);

    res.status(200).json({
      success: true,
      message: "Import completed",
      summary: {
        total: students.length,
        successful: successCount,
        failed: failCount,
      },
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    next(error);
  }
};

const getImportHistory = async (req, res, next) => {
  try {
    const historyQuery = `
      SELECT si.*, u.reg_number as imported_by_user
      FROM student_imports si
      LEFT JOIN users u ON si.imported_by = u.id
      ORDER BY si.imported_at DESC
      LIMIT 20
    `;

    const result = await query(historyQuery);

    res.status(200).json({
      success: true,
      imports: result.rows,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  importStudents,
  getImportHistory,
};
