const express = require("express");
const InventoryController = require("../modules/inventory/inventory.controller");
const { verifyToken } = require("../utils/utils.accessToken");

const router = express.Router();

router.get("/balances", verifyToken, InventoryController.getBalances);
router.get("/machine-shortage", verifyToken, InventoryController.getMachineShortage);
router.get("/machine-weight-differences", verifyToken, InventoryController.getMachineWeightDifferences);
router.get("/batches", verifyToken, InventoryController.getBatches);
router.get("/orders", verifyToken, InventoryController.getOrders);
router.get("/orders/open", verifyToken, InventoryController.getOpenOrders);
router.post("/batches", verifyToken, InventoryController.saveBatch);

module.exports = router;
