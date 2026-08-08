const { BadRequest, NotFound } = require("http-errors");
const Machine = require("./machine.model");

class MachineService {
  static async create(payload, authUser) {
    const code = payload.code?.trim();
    const name = payload.name?.trim();
    const existingMachine = await Machine.findOne({ code: new RegExp(`^${code}$`, "i") });

    if (existingMachine) {
      throw new BadRequest("Machine already exists");
    }

    return Machine.create({
      code,
      name: name || undefined,
      dailyTarget: Number(payload.dailyTarget) || 0,
      createdBy: authUser?._id || undefined
    });
  }

  static async getAll() {
    return Machine.find({}).sort({ code: 1 });
  }

  static async update(id, payload) {
    const code = payload.code?.trim();
    const name = payload.name?.trim();
    const existingMachine = await Machine.findOne({
      code: new RegExp(`^${code}$`, "i"),
      _id: { $ne: id }
    });

    if (existingMachine) {
      throw new BadRequest("Machine already exists");
    }

    const updateData = { code, name: name || undefined };
    if (payload.dailyTarget !== undefined) {
      updateData.dailyTarget = Number(payload.dailyTarget) || 0;
    }

    const machine = await Machine.findByIdAndUpdate(id, updateData, { new: true, runValidators: true });

    if (!machine) {
      throw new NotFound("Machine not found");
    }

    return machine;
  }

  static async remove(id) {
    const machine = await Machine.findByIdAndDelete(id);

    if (!machine) {
      throw new NotFound("Machine not found");
    }

    return machine;
  }
}

module.exports = MachineService;
