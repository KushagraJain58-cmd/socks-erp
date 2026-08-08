const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    bookedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    bookedByName: {
      type: String,
      required: true
    },
    distributorName: {
      type: String,
      required: true,
      trim: true
    },
    retailerName: {
      type: String,
      required: true,
      trim: true
    },
    orderPunchTime: {
      type: Date,
      required: true
    },
    dispatchDate: {
      type: Date,
      required: true
    },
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
    quantity: {
      type: Number,
      required: true
    },
    dispatchedQuantity: {
      type: Number,
      default: 0
    },
    remarks: {
      type: String,
      trim: true
    },
    status: {
      type: String,
      enum: ["Booked", "Partially Dispatched", "Dispatched"],
      default: "Booked"
    },
    dispatchedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Order", orderSchema);
