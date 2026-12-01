const userController = require("../controllers/user.controller");
const router = require("express").Router();
const verifyToken = require("../middleware/verifyToken");

router.get("/", verifyToken, userController.getAllUsers);

module.exports = router;