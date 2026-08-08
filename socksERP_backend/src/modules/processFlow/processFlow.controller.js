const Responses = require("../../utils/utils.response");
const { ProcessFlowService } = require("./processFlow.service");

class ProcessFlowController {
  static async getCurrent(req, res) {
    try {
      const flow = await ProcessFlowService.getCurrentFlow();
      return res.status(200).json(Responses.successResponse("Process flow fetched successfully", flow));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async save(req, res) {
    try {
      const flow = await ProcessFlowService.upsertFlow(req.body, req.authData?.user);
      return res.status(200).json(Responses.successResponse("Process flow saved successfully", flow));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }
}

module.exports = ProcessFlowController;
