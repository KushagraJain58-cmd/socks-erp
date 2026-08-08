const { BadRequest, NotFound } = require("http-errors");
const Brand = require("./brand.model");

class BrandService {
  static async create(payload, authUser) {
    const name = payload.name?.trim();
    const existingBrand = await Brand.findOne({ name: new RegExp(`^${name}$`, "i") });

    if (existingBrand) {
      throw new BadRequest("Brand already exists");
    }

    return Brand.create({
      name,
      createdBy: authUser?._id || undefined
    });
  }

  static async getAll() {
    return Brand.find({}).sort({ name: 1 });
  }

  static async update(id, payload) {
    const name = payload.name?.trim();
    const existingBrand = await Brand.findOne({
      name: new RegExp(`^${name}$`, "i"),
      _id: { $ne: id }
    });

    if (existingBrand) {
      throw new BadRequest("Brand already exists");
    }

    const brand = await Brand.findByIdAndUpdate(
      id,
      { name },
      { new: true, runValidators: true }
    );

    if (!brand) {
      throw new NotFound("Brand not found");
    }

    return brand;
  }

  static async remove(id) {
    const brand = await Brand.findByIdAndDelete(id);

    if (!brand) {
      throw new NotFound("Brand not found");
    }

    return brand;
  }
}

module.exports = BrandService;
