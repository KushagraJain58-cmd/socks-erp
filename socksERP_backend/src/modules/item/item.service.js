const { BadRequest, NotFound } = require("http-errors");
const Brand = require("../brand/brand.model");
const Category = require("../category/category.model");
const Item = require("./item.model");

const NUMERIC_FIELDS = ["itemPrice", "silaiPrice", "mrp", "wsp", "weightDifference"];
const STRING_FIELDS = ["size", "colors", "cylinder", "yarn", "weight"];

function buildDetailFields(payload) {
  const fields = {};

  for (const key of NUMERIC_FIELDS) {
    if (payload[key] === "" || payload[key] === null || payload[key] === undefined) {
      fields[key] = null;
    } else {
      const value = Number(payload[key]);
      fields[key] = Number.isNaN(value) ? null : value;
    }
  }

  for (const key of STRING_FIELDS) {
    fields[key] = typeof payload[key] === "string" ? payload[key].trim() : "";
  }

  return fields;
}

class ItemService {
  static async validateRelations(payload) {
    const brand = await Brand.findById(payload.brand);
    if (!brand) {
      throw new BadRequest("Selected brand does not exist");
    }

    const category = await Category.findById(payload.category);
    if (!category) {
      throw new BadRequest("Selected category does not exist");
    }

    if (String(category.brand) !== String(payload.brand)) {
      throw new BadRequest("Selected category does not belong to the selected brand");
    }
  }

  static async create(payload, authUser) {
    await this.validateRelations(payload);

    const existingItem = await Item.findOne({
      name: payload.name?.trim(),
      brand: payload.brand,
      category: payload.category
    });

    if (existingItem) {
      throw new BadRequest("Item already exists for this brand and category");
    }

    return Item.create({
      name: payload.name?.trim(),
      brand: payload.brand,
      category: payload.category,
      ...buildDetailFields(payload),
      createdBy: authUser?._id || undefined
    });
  }

  static async getAll(filters) {
    const query = {};
    if (filters.brandId) query.brand = filters.brandId;
    if (filters.categoryId) query.category = filters.categoryId;

    return Item.find(query)
      .populate("brand")
      .populate({
        path: "category",
        populate: { path: "qualities" }
      })
      .sort({ name: 1 });
  }

  static async update(id, payload) {
    await this.validateRelations(payload);

    const existingItem = await Item.findOne({
      name: payload.name?.trim(),
      brand: payload.brand,
      category: payload.category,
      _id: { $ne: id }
    });

    if (existingItem) {
      throw new BadRequest("Item already exists for this brand and category");
    }

    const item = await Item.findByIdAndUpdate(
      id,
      {
        name: payload.name?.trim(),
        brand: payload.brand,
        category: payload.category,
        ...buildDetailFields(payload)
      },
      { new: true, runValidators: true }
    )
      .populate("brand")
      .populate({
        path: "category",
        populate: { path: "qualities" }
      });

    if (!item) {
      throw new NotFound("Item not found");
    }

    return item;
  }

  static async remove(id) {
    const item = await Item.findByIdAndDelete(id)
      .populate("brand")
      .populate({
        path: "category",
        populate: { path: "qualities" }
      });

    if (!item) {
      throw new NotFound("Item not found");
    }

    return item;
  }
}

module.exports = ItemService;
