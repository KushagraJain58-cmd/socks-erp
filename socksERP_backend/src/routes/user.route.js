const express = require("express");
const UserController = require("../modules/user/user.controller");
const {
  createUserValidation,
  updateUserValidation,
  loginValidation
} = require("../modules/user/user.validation");
const { verifyToken } = require("../utils/utils.accessToken");
const authorizeRoles = require("../middleware/authorizeRoles");

const router = express.Router();

router.post("/login", loginValidation, UserController.login);
router.post("/", verifyToken, authorizeRoles("Admin", "Manager"), createUserValidation, UserController.createUser);
router.get("/", verifyToken, UserController.getUsers);
router.get("/:id", verifyToken, UserController.getUser);
router.put("/:id", verifyToken, authorizeRoles("Admin", "Manager"), updateUserValidation, UserController.updateUser);
router.delete("/:id", verifyToken, authorizeRoles("Admin", "Manager"), UserController.deleteUser);

module.exports = router;
