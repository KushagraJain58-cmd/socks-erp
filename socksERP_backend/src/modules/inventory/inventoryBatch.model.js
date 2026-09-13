const mongoose = require("mongoose");

const inventoryEntrySchema = new mongoose.Schema(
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
    machine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Machine",
      default: null
    },
    quantity: {
      type: Number,
      required: true
    },
    // Unit the quantity above is recorded in: dozens up to Press, boxes from
    // Finished Stock onwards.
    unit: {
      type: String,
      enum: ["dozens", "boxes"],
      default: "dozens"
    },
    // Loose pieces recorded alongside the boxes (Finished Stock onwards).
    extraPieces: {
      type: Number,
      default: 0
    },
    // Pieces that were left behind at the source stage and could not be boxed.
    wastagePieces: {
      type: Number,
      default: 0
    },
    fromStage: {
      type: String,
      trim: true,
      default: null
    },
    toStage: {
      type: String,
      required: true,
      trim: true
    },
    sourceType: {
      type: String,
      enum: ["inventory", "order"],
      default: "inventory"
    },
    remarks: {
      type: String,
      trim: true
    },
    order: {
      orderNumber: String,
      distributorName: String,
      retailerName: String,
      orderPunchTime: Date,
      dispatchDate: Date,
      bookedByName: String
    },
    linkedOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order"
    }
  },
  { _id: false }
);

const inventoryBatchSchema = new mongoose.Schema(
  {
    stageContext: {
      type: String,
      required: true,
      trim: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    createdByName: {
      type: String,
      required: true
    },
    createdByRole: {
      type: String,
      required: true
    },
    entries: {
      type: [inventoryEntrySchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("InventoryBatch", inventoryBatchSchema);
