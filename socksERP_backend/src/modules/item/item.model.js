const mongoose = require("mongoose");

const itemSchema = new mongoose.Schema(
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
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true
    },
    itemPrice: {
      type: Number,
      default: null
    },
    size: {
      type: String,
      trim: true,
      default: ""
    },
    colors: {
      type: String,
      trim: true,
      default: ""
    },
    silaiPrice: {
      type: Number,
      default: null
    },
    cylinder: {
      type: String,
      trim: true,
      default: ""
    },
    yarn: {
      type: String,
      trim: true,
      default: ""
    },
    weight: {
      type: String,
      trim: true,
      default: ""
    },
    // Allowed +/- difference (in kg) between the recorded weight and the
    // expected weight (weight per dozen x dozens) at Machine stage.
    weightDifference: {
      type: Number,
      default: null
    },
    mrp: {
      type: Number,
      default: null
    },
    wsp: {
      type: Number,
      default: null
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

itemSchema.index({ name: 1, brand: 1, category: 1 }, { unique: true });

module.exports = mongoose.model("Item", itemSchema);
