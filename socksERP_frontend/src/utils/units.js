// Stock is recorded in dozens (12 pieces) up to and including Press. Once it is
// packed at Finished Stock it switches to boxes (10 pieces) and stays in boxes
// for every stage after that. Keep in sync with the backend
// inventory.service.js unit constants.
export const PIECES_PER_DOZEN = 12;
export const PIECES_PER_BOX = 10;
export const BOX_UNIT_STAGES = ["Finished Stock", "Orders", "Dispatched"];
export const PACKING_STAGE = "Finished Stock";

export function getStageUnit(stage) {
  return BOX_UNIT_STAGES.includes(stage) ? "boxes" : "dozens";
}

// "Boxes" / "Dozens" — for column headings and labels.
export function getStageUnitLabel(stage) {
  return getStageUnit(stage) === "boxes" ? "Boxes" : "Dozens";
}

// "Qty (Boxes)" style heading; falls back to a neutral label with no stage.
export function getQuantityLabel(stage, prefix = "Quantity") {
  if (!stage) return prefix;
  return `${prefix} (${getStageUnitLabel(stage)})`;
}
