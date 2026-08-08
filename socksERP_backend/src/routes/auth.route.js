const express = require("express");
const UserController = require("../modules/user/user.controller");
const { loginValidation } = require("../modules/user/user.validation");

const router = express.Router();

router.post("/login", loginValidation, UserController.login);

module.exports = router;
