// test-route.js
const express = require("express");
const router = express.Router();
router.get("/test", (req, res) => res.json({ ok: true }));
console.log("adminCandidateRoutes loaded successfully");
console.log("router type:", typeof router);
console.log("router is function?", typeof router === "function");
module.exports = router;
