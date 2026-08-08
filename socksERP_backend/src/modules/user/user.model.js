const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const USER_ROLES = [
  "Admin",
  "Manager",
  "YarnStaff",
  "MachineStaff",
  "SiliaStaff",
  "UnfinishedStaff",
  "PressPackagingStaff",
  "FinishedStaff",
  "Sales",
  "DispatchStaff"
];

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true
    },
    lastName: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true
    },
    phone: {
      type: String,
      trim: true
    },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true
    },
    password: {
      type: String,
      required: true,
      select: false
    },
    isActive: {
      type: Boolean,
      default: true
    },
    machines: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Machine" }],
      default: []
    },
    allMachines: {
      type: Boolean,
      default: false
    },
    lastLoginAt: {
      type: Date
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin"
    }
  },
  {
    timestamps: true
  }
);

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.statics.publicFields = function publicFields() {
  return {
    password: 0,
    __v: 0
  };
};

const User = mongoose.model("User", userSchema);

module.exports = User;
module.exports.User = User;
module.exports.USER_ROLES = USER_ROLES;
