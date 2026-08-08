const Responses = require("../../utils/utils.response");
const MachineService = require("./machine.service");

class MachineController {
  static async create(req, res) {
    try {
      const machine = await MachineService.create(req.body, req.authData?.user);
      return res.status(201).json(Responses.successResponse("Machine created successfully", machine));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getAll(req, res) {
    try {
      const machines = await MachineService.getAll();
      return res.status(200).json(Responses.successResponse("Machines fetched successfully", machines));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async update(req, res) {
    try {
      const machine = await MachineService.update(req.params.id, req.body);
      return res.status(200).json(Responses.successResponse("Machine updated successfully", machine));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async remove(req, res) {
    try {
      const machine = await MachineService.remove(req.params.id);
      return res.status(200).json(Responses.successResponse("Machine deleted successfully", machine));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }
}

module.exports = MachineController;
