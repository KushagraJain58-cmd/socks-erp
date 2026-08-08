const Responses = require("../../utils/utils.response");
const BrandService = require("./brand.service");

class BrandController {
  static async create(req, res) {
    try {
      const brand = await BrandService.create(req.body, req.authData?.user);
      return res.status(201).json(Responses.successResponse("Brand created successfully", brand));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getAll(req, res) {
    try {
      const brands = await BrandService.getAll();
      return res.status(200).json(Responses.successResponse("Brands fetched successfully", brands));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async update(req, res) {
    try {
      const brand = await BrandService.update(req.params.id, req.body);
      return res.status(200).json(Responses.successResponse("Brand updated successfully", brand));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async remove(req, res) {
    try {
      const brand = await BrandService.remove(req.params.id);
      return res.status(200).json(Responses.successResponse("Brand deleted successfully", brand));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }
}

module.exports = BrandController;
