const router = require("express").Router();
const verifyToken = require("../middleware/verifyToken");
const authController = require('../controllers/auth.controller');
const { authLimiter } = require('../middleware/rateLimiters');

// Public Routes
router.post("/sign-up", authLimiter, authController.signUp);
router.post("/sign-in", authLimiter, authController.signIn);

// Protected Route
router.get("/me", verifyToken, authController.verifyUser);

module.exports = router;
