const express = require("express");
const ProcessFlowController = require("../modules/processFlow/processFlow.controller");
const { verifyToken } = require("../utils/utils.accessToken");
const authorizeRoles = require("../middleware/authorizeRoles");

const router = express.Router();

router.get("/", verifyToken, ProcessFlowController.getCurrent);
router.put("/", verifyToken, authorizeRoles("Admin", "Manager"), ProcessFlowController.save);

module.exports = router;
