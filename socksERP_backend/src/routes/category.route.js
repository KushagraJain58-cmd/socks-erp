const express = require("express");
const CategoryController = require("../modules/category/category.controller");
const { verifyToken } = require("../utils/utils.accessToken");
const authorizeRoles = require("../middleware/authorizeRoles");

const router = express.Router();

router.get("/", verifyToken, CategoryController.getAll);
router.post("/", verifyToken, authorizeRoles("Admin", "Manager"), CategoryController.create);
router.put("/:id", verifyToken, authorizeRoles("Admin", "Manager"), CategoryController.update);
router.delete("/:id", verifyToken, authorizeRoles("Admin", "Manager"), CategoryController.remove);

module.exports = router;
