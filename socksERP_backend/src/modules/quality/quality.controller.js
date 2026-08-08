const Responses = require("../../utils/utils.response");
const QualityService = require("./quality.service");

class QualityController {
  static async create(req, res) {
    try {
      const quality = await QualityService.create(req.body, req.authData?.user);
      return res.status(201).json(Responses.successResponse("Quality created successfully", quality));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getAll(req, res) {
    try {
      const qualities = await QualityService.getAll();
      return res.status(200).json(Responses.successResponse("Qualities fetched successfully", qualities));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async update(req, res) {
    try {
      const quality = await QualityService.update(req.params.id, req.body);
      return res.status(200).json(Responses.successResponse("Quality updated successfully", quality));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async remove(req, res) {
    try {
      const quality = await QualityService.remove(req.params.id);
      return res.status(200).json(Responses.successResponse("Quality deleted successfully", quality));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }
}

module.exports = QualityController;
