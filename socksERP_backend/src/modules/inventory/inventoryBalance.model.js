const mongoose = require("mongoose");

const inventoryBalanceSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Item",
      required: true
    },
    quality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quality",
      required: true
    },
    stage: {
      type: String,
      required: true,
      trim: true
    },
    machine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Machine",
      default: null
    },
    quantity: {
      type: Number,
      required: true,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

inventoryBalanceSchema.index({ item: 1, quality: 1, stage: 1, machine: 1 }, { unique: true });

module.exports = mongoose.model("InventoryBalance", inventoryBalanceSchema);
