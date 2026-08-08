const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      required: true
    },
    qualities: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Quality"
      }
    ],
    forSchool: {
      type: Boolean,
      default: false
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  {
    timestamps: true
  }
);

categorySchema.index({ name: 1, brand: 1 }, { unique: true });

module.exports = mongoose.model("Category", categorySchema);
