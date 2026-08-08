const { validationResult } = require("express-validator");
const Responses = require("../../utils/utils.response");
const UserService = require("./user.service");

function handleValidation(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return null;
  }

  return res.status(400).json(
    Responses.errorResponse({
      message: "Validation failed",
      errors: errors.array()
    })
  );
}

class UserController {
  static async createUser(req, res) {
    const validationResponse = handleValidation(req, res);
    if (validationResponse) return validationResponse;

    try {
      const user = await UserService.createUser(req.body, req.authData?.user);
      return res.status(201).json(Responses.successResponse("User created successfully", user));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getUsers(req, res) {
    try {
      const users = await UserService.getUsers();
      return res.status(200).json(Responses.successResponse("Users fetched successfully", users));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async getUser(req, res) {
    try {
      const user = await UserService.getUserById(req.params.id);
      return res.status(200).json(Responses.successResponse("User fetched successfully", user));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async updateUser(req, res) {
    const validationResponse = handleValidation(req, res);
    if (validationResponse) return validationResponse;

    try {
      const user = await UserService.updateUser(req.params.id, req.body);
      return res.status(200).json(Responses.successResponse("User updated successfully", user));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async deleteUser(req, res) {
    try {
      const user = await UserService.deleteUser(req.params.id);
      return res.status(200).json(Responses.successResponse("User deleted successfully", user));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }

  static async login(req, res) {
    const validationResponse = handleValidation(req, res);
    if (validationResponse) return validationResponse;

    try {
      const authPayload = await UserService.login(req.body);
      return res.status(200).json(Responses.successResponse("Login successful", authPayload));
    } catch (error) {
      return res.status(error.status || 500).json(Responses.errorResponse(error));
    }
  }
}

module.exports = UserController;
