const express = require("express");
const MachineController = require("../modules/machine/machine.controller");
const { verifyToken } = require("../utils/utils.accessToken");
const authorizeRoles = require("../middleware/authorizeRoles");

const router = express.Router();

router.get("/", verifyToken, MachineController.getAll);
router.post("/", verifyToken, authorizeRoles("Admin", "Manager"), MachineController.create);
router.put("/:id", verifyToken, authorizeRoles("Admin", "Manager"), MachineController.update);
router.delete("/:id", verifyToken, authorizeRoles("Admin", "Manager"), MachineController.remove);

module.exports = router;
