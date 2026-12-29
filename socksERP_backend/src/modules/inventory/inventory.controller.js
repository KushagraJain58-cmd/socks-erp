const Responses = require("../../utils/utils.response");
const InventoryService = require("./inventory.service");

class InventoryController {
  static async saveBatch(req, res) {
    try {
      const batch = await InventoryService.saveBatch({
        user: req.authData.user,
        payload: req.body
      });
      return res.status(201).json(Responses.successResponse("Inventory list saved successfully", batch));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getBalances(req, res) {
    try {
      const balances = await InventoryService.getBalances({
        ...req.query,
        user: req.authData.user
      });
      return res.status(200).json(Responses.successResponse("Inventory balances fetched successfully", balances));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getMachineShortage(req, res) {
    try {
      const shortage = await InventoryService.getMachineProductionShortage(req.authData.user, req.query);
      return res.status(200).json(Responses.successResponse("Machine production shortage fetched successfully", shortage));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getMachineWeightDifferences(req, res) {
    try {
      const rows = await InventoryService.getMachineWeightDifferences(req.authData.user, req.query);
      return res.status(200).json(Responses.successResponse("Machine weight differences fetched successfully", rows));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getBatches(req, res) {
    try {
      const batches = await InventoryService.getBatches(req.authData.user);
      return res.status(200).json(Responses.successResponse("Inventory records fetched successfully", batches));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getOpenOrders(req, res) {
    try {
      const orders = await InventoryService.getOpenOrders(req.authData.user);
      return res.status(200).json(Responses.successResponse("Open orders fetched successfully", orders));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getOrders(req, res) {
    try {
      const orders = await InventoryService.getOrders(req.authData.user, req.query);
      return res.status(200).json(Responses.successResponse("Orders fetched successfully", orders));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }
}

module.exports = InventoryController;
