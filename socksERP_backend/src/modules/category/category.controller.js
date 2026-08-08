const Responses = require("../../utils/utils.response");
const CategoryService = require("./category.service");

class CategoryController {
  static async create(req, res) {
    try {
      const category = await CategoryService.create(req.body, req.authData?.user);
      return res.status(201).json(Responses.successResponse("Category created successfully", category));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getAll(req, res) {
    try {
      const categories = await CategoryService.getAll(req.query.brandId);
      return res.status(200).json(Responses.successResponse("Categories fetched successfully", categories));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async update(req, res) {
    try {
      const category = await CategoryService.update(req.params.id, req.body);
      return res.status(200).json(Responses.successResponse("Category updated successfully", category));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async remove(req, res) {
    try {
      const category = await CategoryService.remove(req.params.id);
      return res.status(200).json(Responses.successResponse("Category deleted successfully", category));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }
}

module.exports = CategoryController;
