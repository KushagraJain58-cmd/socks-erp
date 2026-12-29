const { BadRequest, Forbidden, NotFound } = require("http-errors");
const mongoose = require("mongoose");
const Brand = require("../brand/brand.model");
const Category = require("../category/category.model");
const Item = require("../item/item.model");
const Quality = require("../quality/quality.model");
const Machine = require("../machine/machine.model");
const InventoryBalance = require("./inventoryBalance.model");
const InventoryBatch = require("./inventoryBatch.model");
const Order = require("./order.model");
const { ProcessFlowService, DEFAULT_PROCESS_FLOW } = require("../processFlow/processFlow.service");

const ROLE_TO_STAGE = {
  MachineStaff: "Machine",
  SiliaStaff: "Silia",
  UnfinishedStaff: "Unfinished / Loose",
  PressPackagingStaff: "Press",
  FinishedStaff: "Finished Stock",
  Sales: "Orders",
  DispatchStaff: "Dispatched"
};

const PRESS_SOURCE_OPTIONS = ["Machine", "Silia", "Unfinished / Loose"];
const SHORTAGE_PERIODS = ["daily", "weekly", "monthly"];

/* --------------------------------------------------------------------------
 * Units
 * Stock is recorded in dozens (12 pieces) up to and including Press. When it is
 * packed at Finished Stock it switches to boxes (10 pieces) and stays in boxes
 * for every stage after that.
 * ------------------------------------------------------------------------ */
const PIECES_PER_DOZEN = 12;
const PIECES_PER_BOX = 10;
const BOX_UNIT_STAGES = ["Finished Stock", "Orders", "Dispatched"];
const PACKING_STAGE = "Finished Stock";

function getStageUnit(stage) {
  return BOX_UNIT_STAGES.includes(stage) ? "boxes" : "dozens";
}

function toPieces(quantity, stage) {
  const perUnit = getStageUnit(stage) === "boxes" ? PIECES_PER_BOX : PIECES_PER_DOZEN;
  return Number(quantity || 0) * perUnit;
}

function resolveShortageRange(period, dateStr) {
  const now = new Date();
  const refDate = dateStr ? new Date(dateStr) : now;
  if (Number.isNaN(refDate.getTime())) {
    throw new BadRequest("Invalid date");
  }

  let start;
  let end = new Date(refDate);
  end.setHours(23, 59, 59, 999);

  if (period === "weekly") {
    start = new Date(refDate);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  } else if (period === "monthly") {
    start = new Date(refDate.getFullYear(), refDate.getMonth(), 1, 0, 0, 0, 0);
    end = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0, 23, 59, 59, 999);
  } else {
    start = new Date(refDate);
    start.setHours(0, 0, 0, 0);
  }

  if (end > now) {
    end = now;
  }

  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const days = Math.max(1, Math.round((endDay - startDay) / (24 * 60 * 60 * 1000)) + 1);

  return { start, end, days };
}

// Item weight is free text per dozen ("0.5", "0.5 kg", "500g"). A bare number is kg. Returns kg or null.
function parseWeightGrams(value) {
  const match = String(value ?? "").trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|gram|grams)?$/);
  if (!match) return null;
  const amount = Number(match[1]);
  return match[2] && match[2] !== "kg" ? amount / 1000 : amount;
}

function getUserDisplayName(user) {
  return [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || user?.email || "Unknown User";
}

function generateOrderNumber() {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const timePart = `${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
  const randomPart = Math.floor(Math.random() * 900 + 100);
  return `ORD-${datePart}-${timePart}-${randomPart}`;
}

async function adjustBalance({ item, quality, stage, machine, delta, extraDelta = 0, wastageDelta = 0, shortageDelta = 0 }) {
  const balance = await InventoryBalance.findOneAndUpdate(
    { item, quality, stage, machine: machine || null },
    { $inc: { quantity: delta, extraPieces: extraDelta, wastagePieces: wastageDelta, shortagePieces: shortageDelta } },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  );

  // Only drop the row once nothing at all is left on it — a row can still hold
  // extra/wastage pieces after its boxed quantity reaches zero.
  // Fractional dozens (pieces / 12) can leave float dust, so compare with a tolerance.
  if (
    balance &&
    Math.abs(balance.quantity) < 1e-9 &&
    !balance.extraPieces &&
    !balance.wastagePieces &&
    !balance.shortagePieces
  ) {
    await InventoryBalance.deleteOne({ _id: balance._id });
    return null;
  }

  return balance;
}

class InventoryService {
  static async getFlowStages() {
    const processFlow = await ProcessFlowService.getCurrentFlow();
    return processFlow?.stages?.length ? processFlow.stages : DEFAULT_PROCESS_FLOW;
  }

  static resolveTargetStageForUser(user, requestedStage) {
    if (["Admin", "Manager"].includes(user.role)) {
      if (!requestedStage) {
        throw new BadRequest("Stage is required");
      }
      return requestedStage;
    }

    const stage = ROLE_TO_STAGE[user.role];
    if (!stage) {
      throw new Forbidden("You are not allowed to record inventory");
    }
    return stage;
  }

  static resolveSourceStage({ targetStage, requestedSourceStage, flowStages, userRole }) {
    if (targetStage === "Machine") {
      return null;
    }

    if (targetStage === "Press") {
      if (requestedSourceStage) {
        if (!PRESS_SOURCE_OPTIONS.includes(requestedSourceStage)) {
          throw new BadRequest("Invalid source stage for Press");
        }
        return requestedSourceStage;
      }

      if (userRole === "PressPackagingStaff") {
        throw new BadRequest("Source stage is required for Press");
      }
    }

    const stageIndex = flowStages.indexOf(targetStage);
    if (stageIndex <= 0) {
      return null;
    }
    return flowStages[stageIndex - 1];
  }

  static async validateReferences(entry) {
    // Brand and category are derived from the selected item. They may still be
    // passed in (legacy clients) but the item is the source of truth.
    const item = await Item.findById(entry.item).populate("category");
    if (!item) throw new BadRequest("Selected item does not exist");

    const brandId = entry.brand || item.brand;
    const categoryId = entry.category || item.category?._id || item.category;

    const [brand, category, quality] = await Promise.all([
      Brand.findById(brandId),
      Category.findById(categoryId).populate("qualities"),
      Quality.findById(entry.quality)
    ]);
    if (!brand) throw new BadRequest("Selected brand does not exist");
    if (!category) throw new BadRequest("Selected category does not exist");
    if (!quality) throw new BadRequest("Selected quality does not exist");

    if (String(category.brand) !== String(brand._id)) {
      throw new BadRequest("Category does not belong to selected brand");
    }

    if (String(item.brand) !== String(brand._id) || String(item.category?._id) !== String(category._id)) {
      throw new BadRequest("Item does not belong to the selected brand/category");
    }

    const categoryQualityIds = (category.qualities || []).map((entryQuality) => String(entryQuality._id));
    if (!categoryQualityIds.includes(String(quality._id))) {
      throw new BadRequest("Selected quality does not belong to the category");
    }
    return { brand, category, item, quality };
  }

  static validateEntryForStage(entry, targetStage, category) {
    const quantity = Number(entry.quantity || 0);
    const extraPieces = Number(entry.extraPieces || 0);
    const shortagePieces = Number(entry.shortagePieces || 0);
    const wastagePieces = Number(entry.wastagePieces || 0);

    if (targetStage === PACKING_STAGE) {
      // Boxes may be fractional (5.5 boxes = 55 pieces); extra pieces are whole
      // pieces. Either one on its own is a valid record.
      if (Number.isNaN(quantity) || quantity < 0) {
        throw new BadRequest("Quantity (boxes) cannot be negative");
      }
      if (Number.isNaN(extraPieces) || extraPieces < 0 || !Number.isInteger(extraPieces)) {
        throw new BadRequest("Extra pieces must be a whole number of pieces");
      }
      for (const [label, value] of [["Shortage", shortagePieces], ["Wastage", wastagePieces]]) {
        if (Number.isNaN(value) || value < 0 || !Number.isInteger(value)) {
          throw new BadRequest(`${label} must be a whole number of pieces`);
        }
      }
      if (quantity <= 0 && extraPieces <= 0 && shortagePieces <= 0 && wastagePieces <= 0) {
        throw new BadRequest("Enter a quantity in boxes, extra, shortage or wastage pieces");
      }
    } else if (!quantity || quantity <= 0) {
      throw new BadRequest("Quantity must be greater than zero");
    }

    if (targetStage === "Orders") {
      if (!entry.orderDetails?.distributorName || !entry.orderDetails?.retailerName || !entry.orderDetails?.dispatchDate) {
        throw new BadRequest("Order details are required for Orders stage");
      }
    }

    if (targetStage === "Dispatched" && !entry.orderId) {
      throw new BadRequest("Order number selection is required for dispatch");
    }

    if (category.forSchool && ["Machine", "Orders"].includes(targetStage) && !entry.remarks) {
      throw new BadRequest("Remarks are required for school categories");
    }
  }

  static async saveBatch({ user, payload }) {
    const entries = payload.entries;
    if (!Array.isArray(entries) || !entries.length) {
      throw new BadRequest("Entries are required");
    }

    const flowStages = await this.getFlowStages();
    const firstTargetStage = this.resolveTargetStageForUser(user, entries[0].stage);
    try {
      const processedEntries = [];

      for (const rawEntry of entries) {
        const targetStage = this.resolveTargetStageForUser(user, rawEntry.stage);
        const { brand, category, item, quality } = await this.validateReferences(rawEntry);
        this.validateEntryForStage(rawEntry, targetStage, category);

        let machine = null;
        if (targetStage === "Machine" && rawEntry.machine) {
          machine = await Machine.findById(rawEntry.machine);
          if (!machine) throw new BadRequest("Selected machine does not exist");
        }

        const sourceStage = this.resolveSourceStage({
          targetStage,
          requestedSourceStage: rawEntry.sourceStage,
          flowStages,
          userRole: user.role
        });
        const quantity = Number(rawEntry.quantity || 0);
        let extraPieces = 0;
        let wastagePieces = 0;
        let shortagePieces = 0;

        if (targetStage === PACKING_STAGE) {
          // Packing: boxes + extra + shortage + wastage (all in pieces) are
          // deducted from the source stage. Whatever is left stays there.
          extraPieces = Number(rawEntry.extraPieces || 0);
          shortagePieces = Number(rawEntry.shortagePieces || 0);
          wastagePieces = Number(rawEntry.wastagePieces || 0);
          const accountedPieces =
            Math.round(quantity * PIECES_PER_BOX) + extraPieces + shortagePieces + wastagePieces;

          const sourceBalance = sourceStage
            ? await InventoryBalance.findOne({
                item: item._id,
                quality: quality._id,
                stage: sourceStage,
                machine: null
              })
            : null;

          const availablePieces = sourceBalance ? Math.round(toPieces(sourceBalance.quantity, sourceStage)) : 0;
          if (!sourceBalance || availablePieces <= 0) {
            throw new BadRequest(
              `No ${sourceStage} stock available for ${item.name} (${quality.name})`
            );
          }

          if (accountedPieces > availablePieces) {
            throw new BadRequest(
              `Recorded ${accountedPieces} pieces but only ${availablePieces} pieces are available at ${sourceStage} for ${item.name} (${quality.name})`
            );
          }

          await adjustBalance({
            item: item._id,
            quality: quality._id,
            stage: targetStage,
            machine: null,
            delta: quantity,
            extraDelta: extraPieces,
            wastageDelta: wastagePieces,
            shortageDelta: shortagePieces
          });

          // Deduct only what was accounted for; the rest remains at the source.
          await adjustBalance({
            item: item._id,
            quality: quality._id,
            stage: sourceStage,
            machine: null,
            delta: -(accountedPieces / PIECES_PER_DOZEN)
          });
        } else {
          await adjustBalance({
            item: item._id,
            quality: quality._id,
            stage: targetStage,
            machine: machine?._id || null,
            delta: quantity,
          });

          if (sourceStage) {
            await adjustBalance({
              item: item._id,
              quality: quality._id,
              stage: sourceStage,
              delta: -quantity,
            });
          }
        }

        let linkedOrder = null;
        let orderPayload = null;

        if (targetStage === "Orders") {
          const orderNumber = generateOrderNumber();
          const orderPunchTime = new Date();
          linkedOrder = await Order.create(
            [
              {
                orderNumber,
                bookedBy: user._id,
                bookedByName: getUserDisplayName(user),
                distributorName: rawEntry.orderDetails.distributorName,
                retailerName: rawEntry.orderDetails.retailerName,
                orderPunchTime,
                dispatchDate: new Date(rawEntry.orderDetails.dispatchDate),
                item: item._id,
                quality: quality._id,
                brand: brand._id,
                category: category._id,
                quantity: Number(rawEntry.quantity),
                remarks: rawEntry.remarks || "",
                status: "Booked"
              }
            ]
          );
          linkedOrder = linkedOrder[0];
          orderPayload = {
            orderNumber,
            distributorName: linkedOrder.distributorName,
            retailerName: linkedOrder.retailerName,
            orderPunchTime,
            dispatchDate: linkedOrder.dispatchDate,
            bookedByName: linkedOrder.bookedByName
          };
        }

        if (targetStage === "Dispatched") {
          const order = await Order.findById(rawEntry.orderId);
          if (!order) {
            throw new NotFound("Selected order was not found");
          }
          if (order.status === "Dispatched") {
            throw new BadRequest("Selected order is already fully dispatched");
          }

          if (String(order.item) !== String(item._id) || String(order.quality) !== String(quality._id)) {
            throw new BadRequest("Dispatch details do not match the selected order");
          }

          const remainingQuantity = Number(order.quantity) - Number(order.dispatchedQuantity || 0);
          if (Number(rawEntry.quantity) > remainingQuantity) {
            throw new BadRequest(
              `Dispatch quantity exceeds the remaining order quantity (${remainingQuantity})`
            );
          }

          order.dispatchedQuantity = Number(order.dispatchedQuantity || 0) + Number(rawEntry.quantity);
          if (order.dispatchedQuantity >= order.quantity) {
            order.status = "Dispatched";
            order.dispatchedAt = new Date();
          } else {
            order.status = "Partially Dispatched";
          }
          await order.save();
          linkedOrder = order;
          orderPayload = {
            orderNumber: order.orderNumber,
            orderPunchTime: order.orderPunchTime,
            dispatchDate: order.dispatchDate,
            bookedByName: order.bookedByName
          };
        }

        let weightInfo = {};
        if (targetStage === "Machine") {
          const hasWeight = rawEntry.totalWeight !== undefined && rawEntry.totalWeight !== null && rawEntry.totalWeight !== "";
          if (!hasWeight) {
            throw new BadRequest(`Total weight (kg) is required for ${item.name} (${quality.name}) at Machine stage`);
          }
          {
            const recorded = Number(rawEntry.totalWeight);
            if (Number.isNaN(recorded) || recorded <= 0) {
              throw new BadRequest("Total weight must be a number greater than zero (kg)");
            }
            const perDozen = parseWeightGrams(item.weight);
            const allowed = item.weightDifference;
            weightInfo = { recordedWeight: recorded };
            if (perDozen && allowed !== null && allowed !== undefined) {
              const expected = perDozen * quantity;
              const difference = recorded - expected;
              weightInfo = {
                recordedWeight: recorded,
                expectedWeight: expected,
                weightDifference: difference,
                allowedWeightDifference: allowed,
                weightFlagged: Math.abs(difference) > allowed
              };
            }
          }
        }

        processedEntries.push({
          ...weightInfo,
          item: item._id,
          quality: quality._id,
          brand: brand._id,
          category: category._id,
          machine: machine?._id || null,
          quantity,
          unit: getStageUnit(targetStage),
          extraPieces,
          wastagePieces,
          shortagePieces,
          fromStage: sourceStage,
          toStage: targetStage,
          sourceType: targetStage === "Dispatched" ? "order" : "inventory",
          remarks: rawEntry.remarks || "",
          order: orderPayload,
          linkedOrder: linkedOrder?._id || null
        });
      }

      const createdByName = getUserDisplayName(user);
      const [batch] = await InventoryBatch.create(
        [
          {
            stageContext: firstTargetStage,
            createdBy: user._id,
            createdByName,
            createdByRole: user.role,
            entries: processedEntries
          }
        ]
      );
      return batch;
    } catch (error) {
      throw error;
    }
  }

  static async getBalances(filters) {
    if (!["Admin", "Manager"].includes(filters.user.role)) {
      throw new Forbidden("Only Admin and Manager can view current balances");
    }

    const query = {};
    if (filters.itemId) query.item = filters.itemId;
    if (filters.stage) query.stage = filters.stage;
    if (filters.qualityId) query.quality = filters.qualityId;
    if (filters.machineId) query.machine = filters.machineId;

    return InventoryBalance.find(query)
      .populate({
        path: "item",
        populate: [{ path: "brand" }, { path: "category" }]
      })
      .populate("quality")
      .populate("machine")
      .sort({ stage: 1, updatedAt: -1 });
  }

  static async getBatches(user) {
    if (!["Admin", "Manager"].includes(user.role)) {
      throw new Forbidden("Only Admin and Manager can view recorded inventory");
    }

    return InventoryBatch.find({})
      .populate("entries.item")
      .populate("entries.quality")
      .populate("entries.brand")
      .populate("entries.category")
      .populate("entries.machine")
      .sort({ createdAt: -1 });
  }

  static async getMachineWeightDifferences(user, filters = {}) {
    if (!["Admin", "Manager"].includes(user.role)) {
      throw new Forbidden("Only Admin and Manager can view weight differences");
    }

    const createdAt = {};
    if (filters.startDate) createdAt.$gte = new Date(`${filters.startDate}T00:00:00.000`);
    if (filters.endDate) createdAt.$lte = new Date(`${filters.endDate}T23:59:59.999`);
    const query = { "entries.weightFlagged": true };
    if (Object.keys(createdAt).length) query.createdAt = createdAt;

    const batches = await InventoryBatch.find(query)
      .populate("entries.item")
      .populate("entries.quality")
      .populate("entries.brand")
      .populate("entries.category")
      .populate("entries.machine")
      .sort({ createdAt: -1 });

    const rows = [];
    batches.forEach((batch) => {
      (batch.entries || []).forEach((entry) => {
        if (!entry.weightFlagged) return;
        rows.push({
          date: batch.createdAt,
          recordedBy: batch.createdByName,
          item: entry.item,
          quality: entry.quality,
          brand: entry.brand,
          category: entry.category,
          machine: entry.machine,
          quantity: entry.quantity,
          recordedWeight: entry.recordedWeight,
          expectedWeight: entry.expectedWeight,
          weightDifference: entry.weightDifference,
          allowedWeightDifference: entry.allowedWeightDifference
        });
      });
    });
    return rows;
  }

  static async getMachineProductionShortage(user, filters = {}) {
    if (!["Admin", "Manager"].includes(user.role)) {
      throw new Forbidden("Only Admin and Manager can view machine production shortage");
    }

    const period = SHORTAGE_PERIODS.includes(filters.period) ? filters.period : "daily";
    const { start, end, days } = resolveShortageRange(period, filters.date);

    const batches = await InventoryBatch.find({
      createdAt: { $gte: start, $lte: end }
    }).select("entries createdAt");

    const producedByMachine = new Map();
    batches.forEach((batch) => {
      (batch.entries || []).forEach((entry) => {
        if (entry.toStage !== "Machine" || !entry.machine) return;
        const machineId = String(entry.machine);
        producedByMachine.set(machineId, (producedByMachine.get(machineId) || 0) + Number(entry.quantity || 0));
      });
    });

    const machines = await Machine.find({}).sort({ code: 1 });

    const rows = machines.map((machine) => {
      const produced = producedByMachine.get(String(machine._id)) || 0;
      const target = Number(machine.dailyTarget || 0) * days;
      const shortage = Math.max(target - produced, 0);

      return {
        machine: { _id: machine._id, code: machine.code, name: machine.name },
        dailyTarget: machine.dailyTarget || 0,
        target,
        produced,
        shortage
      };
    });

    return {
      period,
      days,
      startDate: start,
      endDate: end,
      rows
    };
  }

  static async getOrders(user, filters = {}) {
    const query = {};

    if (user.role === "Sales") {
      query.bookedBy = user._id;
    } else if (!["Admin", "Manager", "DispatchStaff"].includes(user.role)) {
      throw new Forbidden("You are not authorized to view orders");
    }

    if (filters.status) query.status = filters.status;
    if (filters.brandId) query.brand = filters.brandId;
    if (filters.categoryId) query.category = filters.categoryId;
    if (filters.itemId) query.item = filters.itemId;

    return Order.find(query)
      .populate("item")
      .populate("quality")
      .populate("brand")
      .populate("category")
      .sort({ createdAt: -1 });
  }

  static async getOpenOrders(user) {
    return this.getOrders(user, { status: { $in: ["Booked", "Partially Dispatched"] } });
  }
}

module.exports = InventoryService;
module.exports.PIECES_PER_DOZEN = PIECES_PER_DOZEN;
module.exports.PIECES_PER_BOX = PIECES_PER_BOX;
module.exports.BOX_UNIT_STAGES = BOX_UNIT_STAGES;
module.exports.getStageUnit = getStageUnit;
