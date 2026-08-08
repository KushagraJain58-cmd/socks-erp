const express = require("express");
const BrandController = require("../modules/brand/brand.controller");
const { verifyToken } = require("../utils/utils.accessToken");
const authorizeRoles = require("../middleware/authorizeRoles");

const router = express.Router();

router.get("/", verifyToken, BrandController.getAll);
router.post("/", verifyToken, authorizeRoles("Admin", "Manager"), BrandController.create);
router.put("/:id", verifyToken, authorizeRoles("Admin", "Manager"), BrandController.update);
router.delete("/:id", verifyToken, authorizeRoles("Admin", "Manager"), BrandController.remove);

module.exports = router;
