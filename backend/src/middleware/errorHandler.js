// src/middleware/errorHandler.js

/**
 * Global error handling middleware
 * Catches all errors and sends consistent response format
 */
const errorHandler = (err, req, res, next) => {
  console.error("Error:", err);

  // Default error status and message
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";

  // Handle specific error types
  if (err.code === "23505") {
    // PostgreSQL unique constraint violation
    statusCode = 409;
    message = "Resource already exists";
  }

  if (err.code === "23503") {
    // PostgreSQL foreign key violation
    statusCode = 400;
    message = "Invalid reference to related resource";
  }

  if (err.code === "22P02") {
    // PostgreSQL invalid UUID
    statusCode = 400;
    message = "Invalid ID format";
  }

  // Send error response
  res.status(statusCode).json({
    success: false,
    message: message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

module.exports = errorHandler;
