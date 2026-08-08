const express = require("express");
const QualityController = require("../modules/quality/quality.controller");
const { verifyToken } = require("../utils/utils.accessToken");
const authorizeRoles = require("../middleware/authorizeRoles");

const router = express.Router();

router.get("/", verifyToken, QualityController.getAll);
router.post("/", verifyToken, authorizeRoles("Admin", "Manager"), QualityController.create);
router.put("/:id", verifyToken, authorizeRoles("Admin", "Manager"), QualityController.update);
router.delete("/:id", verifyToken, authorizeRoles("Admin", "Manager"), QualityController.remove);

module.exports = router;
