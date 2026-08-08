const { BadRequest } = require("http-errors");
const ProcessFlow = require("./processFlow.model");

const DEFAULT_PROCESS_FLOW = [
  "Machine",
  "Silia",
  "Unfinished / Loose",
  "Press",
  "Finished Stock",
  "Orders",
  "Dispatched"
];

class ProcessFlowService {
  static validateStages(stages) {
    if (!Array.isArray(stages) || !stages.length) {
      throw new BadRequest("Stages must be a non-empty array");
    }

    const normalizedStages = stages.map((stage) => String(stage).trim()).filter(Boolean);

    if (normalizedStages.length !== stages.length) {
      throw new BadRequest("Stages cannot contain empty values");
    }

    if (new Set(normalizedStages).size !== normalizedStages.length) {
      throw new BadRequest("Stages must be unique");
    }

    return normalizedStages;
  }

  static async getCurrentFlow() {
    const flow = await ProcessFlow.findOne({ key: "default" }).lean();

    if (!flow) {
      return {
        key: "default",
        stages: DEFAULT_PROCESS_FLOW,
        updatedBy: null
      };
    }

    return flow;
  }

  static async upsertFlow(payload, authUser) {
    const stages = this.validateStages(payload.stages);

    return ProcessFlow.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          stages,
          updatedBy: authUser?._id || null
        }
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true
      }
    );
  }
}

module.exports = {
  ProcessFlowService,
  DEFAULT_PROCESS_FLOW
};
