const express = require("express");
const ItemController = require("../modules/item/item.controller");
const { verifyToken } = require("../utils/utils.accessToken");
const authorizeRoles = require("../middleware/authorizeRoles");

const router = express.Router();

router.get("/", verifyToken, ItemController.getAll);
router.post("/", verifyToken, authorizeRoles("Admin", "Manager"), ItemController.create);
router.put("/:id", verifyToken, authorizeRoles("Admin", "Manager"), ItemController.update);
router.delete("/:id", verifyToken, authorizeRoles("Admin", "Manager"), ItemController.remove);

module.exports = router;
