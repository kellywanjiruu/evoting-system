// src/services/auditService.js

const { query } = require("../config/database");

class AuditService {
  async log({ userId, action, entityType, entityId, details, ipAddress }) {
    try {
      const logQuery = `
        INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, created_at
      `;

      const result = await query(logQuery, [
        userId,
        action,
        entityType || null,
        entityId || null,
        details ? JSON.stringify(details) : null,
        ipAddress || null,
      ]);

      return result.rows[0];
    } catch (error) {
      console.error("Audit logging failed:", error.message);
      return null;
    }
  }

  async getLogs({ userId, entityType, limit = 100, offset = 0 }) {
    try {
      let whereConditions = [];
      let params = [];
      let paramCount = 1;

      if (userId) {
        whereConditions.push(`user_id = $${paramCount++}`);
        params.push(userId);
      }

      if (entityType) {
        whereConditions.push(`entity_type = $${paramCount++}`);
        params.push(entityType);
      }

      const whereClause =
        whereConditions.length > 0
          ? `WHERE ${whereConditions.join(" AND ")}`
          : "";
      params.push(limit, offset);

      const logsQuery = `
        SELECT al.*, u.reg_number as user_reg_number
        FROM audit_logs al
        LEFT JOIN users u ON al.user_id = u.id
        ${whereClause}
        ORDER BY al.created_at DESC
        LIMIT $${paramCount++} OFFSET $${paramCount}
      `;

      const result = await query(logsQuery, params);
      return result.rows;
    } catch (error) {
      console.error("Failed to retrieve audit logs:", error.message);
      return [];
    }
  }
}

const auditService = new AuditService();
module.exports = auditService;
