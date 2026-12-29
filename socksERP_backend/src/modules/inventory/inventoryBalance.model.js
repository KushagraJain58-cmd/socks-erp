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
    // Unit depends on the stage: dozens up to and including Press, boxes from
    // Finished Stock onwards (see UNITS_BY_STAGE in inventory.service.js).
    quantity: {
      type: Number,
      required: true,
      default: 0
    },
    // Loose pieces that did not make up a full box. Only used from the Finished
    // Stock stage onwards; always counted in pieces.
    extraPieces: {
      type: Number,
      required: true,
      default: 0
    },
    // Pieces left over at Press that could not be boxed. Always in pieces.
    wastagePieces: {
      type: Number,
      required: true,
      default: 0
    },
    // Pieces short at packing time. Always in pieces.
    shortagePieces: {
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
