const { BadRequest, NotFound } = require("http-errors");
const Brand = require("../brand/brand.model");
const Quality = require("../quality/quality.model");
const Category = require("./category.model");

class CategoryService {
  static async validateRelations(payload) {
    const brand = await Brand.findById(payload.brand);
    if (!brand) {
      throw new BadRequest("Selected brand does not exist");
    }

    if (payload.qualities?.length) {
      const qualityCount = await Quality.countDocuments({
        _id: { $in: payload.qualities }
      });

      if (qualityCount !== payload.qualities.length) {
        throw new BadRequest("One or more selected qualities do not exist");
      }
    }
  }

  static async create(payload, authUser) {
    await this.validateRelations(payload);

    const existingCategory = await Category.findOne({
      name: payload.name?.trim(),
      brand: payload.brand
    });

    if (existingCategory) {
      throw new BadRequest("Category already exists for this brand");
    }

    return Category.create({
      name: payload.name?.trim(),
      brand: payload.brand,
      qualities: payload.qualities || [],
      forSchool: Boolean(payload.forSchool),
      createdBy: authUser?._id || undefined
    });
  }

  static async getAll(brandId) {
    const query = brandId ? { brand: brandId } : {};
    return Category.find(query)
      .populate("brand")
      .populate("qualities")
      .sort({ name: 1 });
  }

  static async update(id, payload) {
    await this.validateRelations(payload);

    const existingCategory = await Category.findOne({
      name: payload.name?.trim(),
      brand: payload.brand,
      _id: { $ne: id }
    });

    if (existingCategory) {
      throw new BadRequest("Category already exists for this brand");
    }

    const category = await Category.findByIdAndUpdate(
      id,
      {
        name: payload.name?.trim(),
        brand: payload.brand,
        qualities: payload.qualities || [],
        forSchool: Boolean(payload.forSchool)
      },
      { new: true, runValidators: true }
    )
      .populate("brand")
      .populate("qualities");

    if (!category) {
      throw new NotFound("Category not found");
    }

    return category;
  }

  static async remove(id) {
    const category = await Category.findByIdAndDelete(id)
      .populate("brand")
      .populate("qualities");

    if (!category) {
      throw new NotFound("Category not found");
    }

    return category;
  }
}

module.exports = CategoryService;
