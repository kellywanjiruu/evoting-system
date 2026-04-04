/* ============================================
   INPUT VALIDATION MIDDLEWARE
   Using Joi for schema validation
   ============================================ */

const Joi = require("joi");

/**
 * Generic validation middleware factory
 * @param {Joi.Schema} schema - Joi validation schema
 * @returns {Function} Express middleware
 */
const validate = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false, // Return all errors
      stripUnknown: true, // Remove unknown fields
    });

    if (error) {
      const errors = error.details.map((detail) => detail.message);
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors,
      });
    }

    // Replace req.body with validated and sanitized data
    req.body = value;
    next();
  };
};

/**
 * Validation schemas
 */
const schemas = {
  // Login validation
  login: Joi.object({
    reg_number: Joi.string()
      .trim()
      .min(5)
      .max(50)
      .pattern(/^(MUT\/|ADMIN)/i)
      .required()
      .messages({
        "string.pattern.base": "Admission number must start with MUT/ or ADMIN",
        "string.min": "Admission number must be at least 5 characters",
        "string.max": "Admission number must not exceed 50 characters",
        "any.required": "Admission number is required",
      }),
    password: Joi.string().min(6).required().messages({
      "string.min": "Password must be at least 6 characters",
      "any.required": "Password is required",
    }),
  }),
  password: Joi.string().min(6).required().messages({
    "string.min": "Password must be at least 6 characters",
    "any.required": "Password is required",
  }),

  // Cast vote validation
  vote: Joi.object({
    candidate_id: Joi.string().uuid().required().messages({
      "string.guid": "Invalid candidate ID format",
      "any.required": "Candidate ID is required",
    }),
    position_id: Joi.string().uuid().required().messages({
      "string.guid": "Invalid position ID format",
      "any.required": "Position ID is required",
    }),
  }),

  // Add/Update candidate validation
  candidate: Joi.object({
    user_id: Joi.string().uuid().required(),
    position_id: Joi.string().uuid().required(),
    team_id: Joi.string().uuid().optional().allow(null),
    manifesto: Joi.string().min(50).max(1000).required().messages({
      "string.min": "Manifesto must be at least 50 characters",
      "string.max": "Manifesto must not exceed 1000 characters",
    }),
    approval_status: Joi.string()
      .valid("pending", "approved", "rejected")
      .default("pending"),
  }),

  // Update candidate (partial)
  candidateUpdate: Joi.object({
    position_id: Joi.string().uuid().optional(),
    team_id: Joi.string().uuid().optional().allow(null),
    manifesto: Joi.string().min(50).max(1000).optional(),
    approval_status: Joi.string()
      .valid("pending", "approved", "rejected")
      .optional(),
  }).min(1), // At least one field required

  // Election configuration
  election: Joi.object({
    title: Joi.string().min(10).max(255).required(),
    description: Joi.string().max(1000).optional().allow(""),
    start_date: Joi.date().iso().required(),
    end_date: Joi.date()
      .iso()
      .greater(Joi.ref("start_date"))
      .required()
      .messages({
        "date.greater": "End date must be after start date",
      }),
    is_active: Joi.boolean().optional(),
  }),

  // Update election (partial)
  electionUpdate: Joi.object({
    title: Joi.string().min(10).max(255).optional(),
    description: Joi.string().max(1000).optional().allow(""),
    start_date: Joi.date().iso().optional(),
    end_date: Joi.date().iso().optional(),
    is_active: Joi.boolean().optional(),
  }).min(1),

  // Team validation
  team: Joi.object({
    name: Joi.string().min(3).max(255).required(),
    description: Joi.string().max(1000).optional().allow(""),
    logo_url: Joi.string().uri().max(500).optional().allow(""),
    color: Joi.string()
      .pattern(/^#[0-9A-Fa-f]{6}$/)
      .optional()
      .messages({
        "string.pattern.base": "Color must be a valid hex code (e.g., #1a6b3c)",
      }),
  }),
};

/**
 * Export validation middleware for each schema
 */
module.exports = {
  validate,
  validateLogin: validate(schemas.login),
  validateVote: validate(schemas.vote),
  validateCandidate: validate(schemas.candidate),
  validateCandidateUpdate: validate(schemas.candidateUpdate),
  validateElection: validate(schemas.election),
  validateElectionUpdate: validate(schemas.electionUpdate),
  validateTeam: validate(schemas.team),
};
