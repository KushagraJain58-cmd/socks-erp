const Responses = require("../../utils/utils.response");
const ItemService = require("./item.service");

class ItemController {
  static async create(req, res) {
    try {
      const item = await ItemService.create(req.body, req.authData?.user);
      return res.status(201).json(Responses.successResponse("Item created successfully", item));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getAll(req, res) {
    try {
      const items = await ItemService.getAll(req.query);
      return res.status(200).json(Responses.successResponse("Items fetched successfully", items));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async update(req, res) {
    try {
      const item = await ItemService.update(req.params.id, req.body);
      return res.status(200).json(Responses.successResponse("Item updated successfully", item));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async remove(req, res) {
    try {
      const item = await ItemService.remove(req.params.id);
      return res.status(200).json(Responses.successResponse("Item deleted successfully", item));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }
}

module.exports = ItemController;
