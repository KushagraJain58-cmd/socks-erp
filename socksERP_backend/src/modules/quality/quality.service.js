const { BadRequest, NotFound } = require("http-errors");
const Quality = require("./quality.model");

class QualityService {
  static async create(payload, authUser) {
    const name = payload.name?.trim();
    const existingQuality = await Quality.findOne({ name: new RegExp(`^${name}$`, "i") });

    if (existingQuality) {
      throw new BadRequest("Quality already exists");
    }

    return Quality.create({
      name,
      createdBy: authUser?._id || undefined
    });
  }

  static async getAll() {
    return Quality.find({}).sort({ name: 1 });
  }

  static async update(id, payload) {
    const name = payload.name?.trim();
    const existingQuality = await Quality.findOne({
      name: new RegExp(`^${name}$`, "i"),
      _id: { $ne: id }
    });

    if (existingQuality) {
      throw new BadRequest("Quality already exists");
    }

    const quality = await Quality.findByIdAndUpdate(
      id,
      { name },
      { new: true, runValidators: true }
    );

    if (!quality) {
      throw new NotFound("Quality not found");
    }

    return quality;
  }

  static async remove(id) {
    const quality = await Quality.findByIdAndDelete(id);

    if (!quality) {
      throw new NotFound("Quality not found");
    }

    return quality;
  }
}

module.exports = QualityService;
