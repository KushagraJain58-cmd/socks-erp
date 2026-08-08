const mongoose = require("mongoose");

const processFlowSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default",
      unique: true
    },
    stages: [
      {
        type: String,
        required: true,
        trim: true
      }
    ],
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  {
    timestamps: true,
    collection: "process_flow"
  }
);

module.exports = mongoose.model("ProcessFlow", processFlowSchema);
