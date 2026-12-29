import * as XLSX from "xlsx-js-style";

// All weights are recorded and shown in kg.
export function formatWeight(kg) {
  if (kg === null || kg === undefined || Number.isNaN(Number(kg))) return "--";
  return `${Math.round(Number(kg) * 1000) / 1000} kg`;
}

export function formatDate(value) {
  if (!value) return "--";
  return new Date(value).toLocaleDateString("en-IN");
}

// Distinct, sorted quality names present in a set of balance rows.
export function getQualityColumns(balances) {
  return Array.from(new Set(balances.map((entry) => entry.quality?.name).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b)
  );
}

// Group balance rows into brand/category sections, each holding item rows with
// per-quality quantities and a running total. Used by the balance matrix views.
// Pass { byStage: true } to additionally split groups per stage (the stage is
// then exposed on each group as `group.stage`). `valueKey` picks which numeric
// field of a balance row is summed — "quantity" (default), "extraPieces" or
// "wastagePieces".
export function groupBalances(balances, { byStage = false, valueKey = "quantity" } = {}) {
  const groups = new Map();

  balances.forEach((entry) => {
    const brandName = entry.item?.brand?.name || "--";
    const categoryName = entry.item?.category?.name || "--";
    const stage = byStage ? entry.stage || "--" : null;
    const groupKey = byStage ? `${stage}__${brandName}__${categoryName}` : `${brandName}__${categoryName}`;

    if (!groups.has(groupKey)) {
      groups.set(groupKey, { stage, brand: brandName, category: categoryName, items: new Map() });
    }

    const group = groups.get(groupKey);
    const itemId = entry.item?._id || `${entry.item?.name}-${entry.quality?.name}`;

    if (!group.items.has(itemId)) {
      group.items.set(itemId, {
        itemId,
        itemName: entry.item?.name || "--",
        updatedAt: entry.updatedAt,
        quantities: {},
        total: 0
      });
    }

    const itemRow = group.items.get(itemId);
    const qualityName = entry.quality?.name || "--";
    const quantity = Number(entry[valueKey] || 0);

    itemRow.quantities[qualityName] = (itemRow.quantities[qualityName] || 0) + quantity;
    itemRow.total += quantity;

    if (!itemRow.updatedAt || new Date(entry.updatedAt) > new Date(itemRow.updatedAt)) {
      itemRow.updatedAt = entry.updatedAt;
    }
  });

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      items: Array.from(group.items.values()).sort((a, b) => a.itemName.localeCompare(b.itemName))
    }))
    .sort((a, b) =>
      `${a.stage || ""} ${a.brand} ${a.category}`.localeCompare(`${b.stage || ""} ${b.brand} ${b.category}`)
    );
}

// Heading for a balance group, prefixing the stage when present.
export function groupHeading(group) {
  return group.stage ? `${group.stage} — ${group.brand} / ${group.category}` : `${group.brand} / ${group.category}`;
}

// Distinct, sorted brand names from balance rows.
export function getBrandOptions(balances) {
  return Array.from(new Set(balances.map((entry) => entry.item?.brand?.name).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b)
  );
}

// Distinct, sorted category names from balance rows, optionally scoped to a brand.
export function getCategoryOptions(balances, brand) {
  return Array.from(
    new Set(
      balances
        .filter((entry) => !brand || entry.item?.brand?.name === brand)
        .map((entry) => entry.item?.category?.name)
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));
}

/* -------------------------------------------------------------------------- */
/*  Styled Excel export                                                        */
/* -------------------------------------------------------------------------- */

const THIN = { style: "thin", color: { rgb: "FFCBD5E1" } };
const BORDER_ALL = { top: THIN, bottom: THIN, left: THIN, right: THIN };

// Row-level style presets, keyed by the `style` field of a block.
const STYLE_PRESETS = {
  title: {
    font: { bold: true, sz: 20, color: { rgb: "FFFFFFFF" } },
    fill: { patternType: "solid", fgColor: { rgb: "FF0F766E" } },
    alignment: { horizontal: "center", vertical: "center" }
  },
  group: {
    font: { bold: true, sz: 15, color: { rgb: "FF0F172A" } },
    fill: { patternType: "solid", fgColor: { rgb: "FFD1FAE5" } },
    alignment: { horizontal: "left", vertical: "center" },
    border: BORDER_ALL
  },
  header: {
    font: { bold: true, sz: 14, color: { rgb: "FFFFFFFF" } },
    fill: { patternType: "solid", fgColor: { rgb: "FF334155" } },
    alignment: { horizontal: "center", vertical: "center" },
    border: BORDER_ALL
  },
  data: {
    font: { sz: 13, color: { rgb: "FF0F172A" } },
    alignment: { vertical: "center" },
    border: BORDER_ALL
  },
  dataStrong: {
    font: { sz: 13, bold: true, color: { rgb: "FF0F172A" } },
    alignment: { vertical: "center" },
    border: BORDER_ALL
  },
  dataNegative: {
    font: { sz: 13, bold: true, color: { rgb: "FFDC2626" } },
    alignment: { vertical: "center" },
    border: BORDER_ALL
  }
};

const ROW_HEIGHTS = { title: 36, group: 26, header: 24 };
const DEFAULT_ROW_HEIGHT = 18;

// Build a styled worksheet from an ordered list of "blocks".
// Each block: { cells: [...], style: "title"|"group"|"header"|"data"|...,
//   merge?: boolean, cellStyles?: { [colIndex]: presetName } }
function buildStyledSheet(blocks, colWidths) {
  const maxCols = Math.max(1, ...blocks.map((block) => block.cells.length));
  const aoa = blocks.map((block) => {
    const row = block.cells.slice();
    while (row.length < maxCols) row.push("");
    return row;
  });

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const merges = [];

  blocks.forEach((block, rowIndex) => {
    const basePreset = STYLE_PRESETS[block.style] || STYLE_PRESETS.data;
    const span = block.merge ? maxCols : block.cells.length;

    for (let col = 0; col < span; col += 1) {
      const address = XLSX.utils.encode_cell({ r: rowIndex, c: col });
      if (!worksheet[address]) worksheet[address] = { t: "s", v: "" };
      const overridePreset = block.cellStyles && block.cellStyles[col];
      worksheet[address].s = overridePreset ? STYLE_PRESETS[overridePreset] : basePreset;
    }

    if (block.merge && maxCols > 1) {
      merges.push({ s: { r: rowIndex, c: 0 }, e: { r: rowIndex, c: maxCols - 1 } });
    }
  });

  worksheet["!merges"] = merges;
  worksheet["!cols"] = colWidths || Array.from({ length: maxCols }, () => ({ wch: 16 }));
  worksheet["!rows"] = blocks.map((block) => ({ hpt: ROW_HEIGHTS[block.style] || DEFAULT_ROW_HEIGHT }));

  return worksheet;
}

function downloadWorkbook(worksheet, sheetName, fileName) {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, fileName);
}

// Matrix export (Current Balances / Finished Stock): one section per
// brand/category group, each with a header row and one row per item, columns
// being the quality names plus a Total (and optionally Last Updated).
export function exportBalanceMatrix({
  title,
  groups,
  qualityColumns,
  sheetName,
  fileName,
  includeLastUpdated = false
}) {
  const blocks = [];
  const headerCells = ["Item", ...qualityColumns, "Total"];
  if (includeLastUpdated) headerCells.push("Last Updated");
  const totalCols = headerCells.length;

  blocks.push({ cells: [title], style: "title", merge: true });

  if (!groups.length) {
    blocks.push({ cells: ["No records found"], style: "data", merge: true });
  }

  groups.forEach((group) => {
    blocks.push({ cells: [groupHeading(group)], style: "group", merge: true });
    blocks.push({ cells: headerCells, style: "header" });

    group.items.forEach((item) => {
      const cellStyles = {};
      const row = [item.itemName];
      qualityColumns.forEach((quality, index) => {
        const value = item.quantities[quality] || 0;
        row.push(value);
        if (value < 0) cellStyles[index + 1] = "dataNegative";
      });
      row.push(item.total);
      cellStyles[totalCols - (includeLastUpdated ? 2 : 1)] = "dataStrong";
      if (includeLastUpdated) row.push(formatDate(item.updatedAt));
      blocks.push({ cells: row, style: "data", cellStyles });
    });
  });

  const colWidths = [{ wch: 26 }, ...qualityColumns.map(() => ({ wch: 10 })), { wch: 10 }];
  if (includeLastUpdated) colWidths.push({ wch: 16 });

  downloadWorkbook(buildStyledSheet(blocks, colWidths), sheetName, fileName);
}

// Zero-balance list export: a title, then per category a group title followed
// by the bare item names (single column, as in the reference layout).
export function exportZeroBalanceList({ title, groups, sheetName, fileName }) {
  const blocks = [{ cells: [title], style: "title", merge: true }];

  if (!groups.length) {
    blocks.push({ cells: ["No records found"], style: "data" });
  }

  groups.forEach((group) => {
    blocks.push({ cells: [`${group.brand} / ${group.category}`], style: "group" });
    group.rows.forEach((row) => {
      blocks.push({ cells: [row.itemName], style: "data" });
    });
    blocks.push({ cells: [""], style: "data" });
  });

  downloadWorkbook(buildStyledSheet(blocks, [{ wch: 40 }]), sheetName, fileName);
}

// Machine production-shortage export: title then a header row and one row per machine.
export function exportMachineShortage({ title, rows, sheetName, fileName }) {
  const blocks = [{ cells: [title], style: "title", merge: true }];
  const headerCells = ["Machine", "Daily Target", "Target (Period)", "Produced", "Shortage"];

  blocks.push({ cells: headerCells, style: "header" });

  if (!rows.length) {
    blocks.push({ cells: ["No machines found"], style: "data", merge: true });
  }

  rows.forEach((row) => {
    const cellStyles = {};
    if (row.shortage > 0) cellStyles[4] = "dataNegative";
    blocks.push({
      cells: [
        row.machine?.name ? `${row.machine.code} — ${row.machine.name}` : row.machine?.code || "--",
        row.dailyTarget,
        row.target,
        row.produced,
        row.shortage
      ],
      style: "data",
      cellStyles
    });
  });

  const colWidths = [{ wch: 28 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 14 }];
  downloadWorkbook(buildStyledSheet(blocks, colWidths), sheetName, fileName);
}

// Stock-shortage export: title then a header row and one row per shortage.
export function exportStockShortage({ title, groups, sheetName, fileName }) {
  const blocks = [{ cells: [title], style: "title", merge: true }];
  const headerCells = ["Item", "Color", "Stage", "Shortage"];

  if (!groups.length) {
    blocks.push({ cells: ["No records found"], style: "data", merge: true });
  }

  groups.forEach((group) => {
    blocks.push({ cells: [`${group.brand} / ${group.category}`], style: "group", merge: true });
    blocks.push({ cells: headerCells, style: "header" });
    group.rows.forEach((row) => {
      blocks.push({
        cells: [row.itemName, row.qualityName, row.stage, Math.abs(row.quantity)],
        style: "data",
        cellStyles: { 3: "dataNegative" }
      });
    });
  });

  const colWidths = [{ wch: 26 }, { wch: 14 }, { wch: 18 }, { wch: 12 }];
  downloadWorkbook(buildStyledSheet(blocks, colWidths), sheetName, fileName);
}
