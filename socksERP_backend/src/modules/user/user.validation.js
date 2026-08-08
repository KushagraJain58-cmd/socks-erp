const { body } = require("express-validator");
const { USER_ROLES } = require("./user.model");

const createUserValidation = [
  body("firstName")
    .trim()
    .notEmpty()
    .withMessage("First name is required"),
  body("lastName")
    .trim()
    .notEmpty()
    .withMessage("Last name is required"),
  body("email")
    .trim()
    .isEmail()
    .withMessage("Valid email is required"),
  body("phone")
    .optional({ nullable: true, checkFalsy: true })
    .isString()
    .withMessage("Phone must be a string"),
  body("role")
    .trim()
    .isIn(USER_ROLES)
    .withMessage(`Role must be one of: ${USER_ROLES.join(", ")}`),
  body("password")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long"),
  body("machines")
    .optional({ nullable: true })
    .isArray()
    .withMessage("Machines must be an array of machine ids"),
  body("allMachines")
    .optional()
    .isBoolean()
    .withMessage("allMachines must be a boolean")
];

const updateUserValidation = [
  body("firstName")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("First name cannot be empty"),
  body("lastName")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Last name cannot be empty"),
  body("email")
    .optional()
    .trim()
    .isEmail()
    .withMessage("Valid email is required"),
  body("phone")
    .optional({ nullable: true })
    .isString()
    .withMessage("Phone must be a string"),
  body("role")
    .optional()
    .trim()
    .isIn(USER_ROLES)
    .withMessage(`Role must be one of: ${USER_ROLES.join(", ")}`),
  body("password")
    .optional()
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long"),
  body("isActive")
    .optional()
    .isBoolean()
    .withMessage("isActive must be a boolean"),
  body("machines")
    .optional({ nullable: true })
    .isArray()
    .withMessage("Machines must be an array of machine ids"),
  body("allMachines")
    .optional()
    .isBoolean()
    .withMessage("allMachines must be a boolean")
];

const loginValidation = [
  body("password")
    .notEmpty()
    .withMessage("Password is required"),
  body()
    .custom((value) => {
      if (!value?.email && !value?.username) {
        throw new Error("Email is required");
      }
      return true;
    })
];

module.exports = {
  createUserValidation,
  updateUserValidation,
  loginValidation
};
