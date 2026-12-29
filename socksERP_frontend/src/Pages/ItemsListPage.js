import React, { useContext, useEffect, useRef, useState } from "react";
import { AlertTriangle, Download, Edit3, Info, PackageSearch, Plus, Save, Trash2, Upload } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import * as XLSX from "xlsx-js-style";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";
import { PACKING_STAGE, PIECES_PER_BOX, PIECES_PER_DOZEN, getQuantityLabel, getStageUnit, getStageUnitLabel } from "../utils/units";
import ConfirmModal from "../Components/ConfirmModal";
import { formatWeight } from "../utils/balanceHelpers";

const STAGE_TEMPLATE_COLUMNS = {
  Machine: ["Item Name", "Color & Size", "Quantity (Dozens)", "Machine Code", "Remarks"],
  Silia: ["Item Name", "Color & Size", "Quantity (Dozens)", "Remarks"],
  "Unfinished / Loose": ["Item Name", "Color & Size", "Quantity (Dozens)", "Remarks"],
  Press: ["Item Name", "Color & Size", "Quantity (Dozens)", "Source", "Remarks"],
  "Finished Stock": ["Item Name", "Color & Size", "Quantity (Boxes)", "Extra Pieces", "Shortage Pieces", "Wastage Pieces", "Remarks"],
  Orders: ["Item Name", "Color & Size", "Quantity (Boxes)", "Distributor Name", "Retailer Name", "Dispatch Date", "Remarks"],
  Dispatched: ["Order Number", "Quantity (Boxes)"]
};

const STAGE_TEMPLATE_SAMPLE = {
  Machine: ["Axel", "KH", 50, "M-01", ""],
  Silia: ["Axel", "KH", 50, ""],
  "Unfinished / Loose": ["Axel", "KH", 50, ""],
  Press: ["Axel", "KH", 50, "Machine", ""],
  "Finished Stock": ["Axel", "KH", 5.5, 0, ""],
  Orders: ["Axel", "KH", 20, "ABC Distributors", "XYZ Retail", "2026-08-01", ""],
  Dispatched: ["ORD-20260717-101530-123", 20]
};

function toIsoDate(value) {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

function normalizeRow(row) {
  const normalized = {};
  Object.keys(row).forEach((key) => {
    const value = row[key];
    normalized[key.trim().toLowerCase()] = typeof value === "string" ? value.trim() : value;
  });
  return normalized;
}

function getField(normalized, ...names) {
  for (const name of names) {
    const value = normalized[name.toLowerCase()];
    if (value !== undefined && value !== "") return value;
  }
  return "";
}

const roleToStage = {
  MachineStaff: "Machine",
  SiliaStaff: "Silia",
  UnfinishedStaff: "Unfinished / Loose",
  PressPackagingStaff: "Press",
  FinishedStaff: "Finished Stock",
  Sales: "Orders",
  DispatchStaff: "Dispatched"
};

const pressSourceCandidates = ["Machine", "Silia", "Unfinished / Loose"];

const initialForm = {
  stage: "",
  sourceStage: "",
  brand: "",
  category: "",
  item: "",
  quality: "",
  quantity: "",
  extraPieces: "",
  shortagePieces: "",
  wastagePieces: "",
  remarks: "",
  distributorName: "",
  retailerName: "",
  dispatchDate: "",
  orderId: "",
  machine: ""
};

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function getStageForUser(user, flowStages) {
  if (!user) return "";
  if (["Admin", "Manager"].includes(user.role)) return "";
  const mappedStage = roleToStage[user.role];
  return flowStages.includes(mappedStage) ? mappedStage : "";
}

function formatDateTime(value) {
  if (!value) return "--";
  return new Date(value).toLocaleString("en-IN");
}

function formatDate(value) {
  if (!value) return "--";
  return new Date(value).toLocaleDateString("en-IN");
}

function ItemsListPage() {
  const axiosInstance = useAxiosInstance();
  const queryClient = useQueryClient();
  const { user: rawUser } = useContext(AppContext);
  const user = getCurrentUser(rawUser);

  const isPrivileged = ["Admin", "Manager"].includes(user?.role);
  const canLoadOpenOrders = ["Admin", "Manager", "DispatchStaff"].includes(user?.role);

  const [form, setForm] = useState(initialForm);
  const [pendingEntries, setPendingEntries] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const [pageError, setPageError] = useState("");
  const [uploadErrors, setUploadErrors] = useState([]);
  const [uploadSummary, setUploadSummary] = useState(null);
  const fileInputRef = useRef(null);

  const processFlowQuery = useQuery(
    ["inventory-process-flow"],
    () => axiosInstance.get("/api/process-flow"),
    { refetchOnWindowFocus: false }
  );
  const itemsQuery = useQuery(
    ["inventory-items"],
    () => axiosInstance.get("/api/items"),
    { refetchOnWindowFocus: false }
  );
  const openOrdersQuery = useQuery(
    ["inventory-open-orders"],
    () => axiosInstance.get("/api/inventory/orders/open"),
    { enabled: canLoadOpenOrders, refetchOnWindowFocus: false }
  );
  const machinesQuery = useQuery(
    ["inventory-machines"],
    () => axiosInstance.get("/api/machines"),
    { refetchOnWindowFocus: false }
  );

  const pressBalanceQuery = useQuery(
    ["inventory-press-balance", form.item, form.quality],
    () => axiosInstance.get("/api/inventory/balances", { params: { stage: "Press", itemId: form.item } }),
    { enabled: form.stage === PACKING_STAGE && Boolean(form.item && form.quality), refetchOnWindowFocus: false }
  );

  const flowStages = processFlowQuery.data?.data?.data?.stages || [];
  const items = itemsQuery.data?.data?.data || [];
  const openOrders = openOrdersQuery.data?.data?.data || [];
  const allMachines = machinesQuery.data?.data?.data || [];
  const userMachineIds = (user?.machines || []).map((machine) => machine._id || machine);
  const machineOptions =
    isPrivileged || user?.allMachines
      ? allMachines
      : allMachines.filter((machine) => userMachineIds.includes(machine._id));

  const effectiveUserStage = getStageForUser(user, flowStages);
  const stageOptions = isPrivileged ? flowStages : effectiveUserStage ? [effectiveUserStage] : [];
  useEffect(() => {
    if (!isPrivileged && effectiveUserStage) {
      setForm((prev) => ({
        ...prev,
        stage: effectiveUserStage
      }));
    }
  }, [effectiveUserStage, isPrivileged]);

  const selectedItem = items.find((item) => item._id === form.item) || null;
  const selectedCategory = selectedItem?.category || null;
  const qualityOptions = selectedCategory?.qualities || [];
  const selectedOrder = openOrders.find((order) => order._id === form.orderId) || null;
  const selectedOrderRemaining = selectedOrder
    ? Number(selectedOrder.quantity) - Number(selectedOrder.dispatchedQuantity || 0)
    : null;
  const pressSourceOptions = pressSourceCandidates.filter((stage) => flowStages.includes(stage));
  const isDispatchStageLocked = form.stage === "Dispatched" && Boolean(form.orderId);
  const isPackingStage = form.stage === PACKING_STAGE;
  const stageUnit = getStageUnit(form.stage);
  const packedPieces = isPackingStage
    ? Number(form.quantity || 0) * PIECES_PER_BOX +
      Number(form.extraPieces || 0) +
      Number(form.shortagePieces || 0) +
      Number(form.wastagePieces || 0)
    : 0;

  // Press balance (dozens) for the selected item + colour, shown while packing.
  const pressDozens = isPackingStage && form.item && form.quality
    ? (pressBalanceQuery.data?.data?.data || [])
        .filter((row) => (row.quality?._id || row.quality) === form.quality && !row.machine)
        .reduce((sum, row) => sum + Number(row.quantity || 0), 0)
    : null;
  const pressPieces = pressDozens === null || !pressBalanceQuery.isSuccess ? null : Math.round(pressDozens * PIECES_PER_DOZEN);

  // "Expected 1000 g ± 100" for a Machine row, from the item's weight per dozen.
  const getExpectedWeightHint = (entry) => {
    const itemRecord = items.find((candidate) => candidate._id === entry.item);
    const match = String(itemRecord?.weight || "").trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|gram|grams)?$/);
    if (!match) return "";
    const perDozen = Number(match[1]) / (match[2] && match[2] !== "kg" ? 1000 : 1);
    const expected = perDozen * Number(entry.quantity || 0);
    const allowed = itemRecord?.weightDifference;
    return `Expected ${formatWeight(expected)}${allowed != null ? ` ± ${formatWeight(allowed)}` : ""}`;
  };

  const [pendingSavePayload, setPendingSavePayload] = useState(null);

  const saveListMutation = useMutation(
    (payload) => axiosInstance.post("/api/inventory/batches", payload),
    {
      onSuccess: () => {
        setPendingSavePayload(null);
        setPendingEntries([]);
        setEditingIndex(null);
        setForm({
          ...initialForm,
          stage: isPrivileged ? "" : effectiveUserStage
        });
        setPageError("");
        queryClient.invalidateQueries("inventory-open-orders");
        queryClient.invalidateQueries("inventory-batches");
      },
      onError: (error) => {
        setPendingSavePayload(null);
        setPageError(error?.response?.data?.message || "Unable to save list");
      }
    }
  );

  // School categories carry special instructions, so the note box is shown at
  // every stage (not just Machine/Orders) so each stage knows what to do.
  const isSchoolItem = Boolean(selectedCategory?.forSchool);
  const remarksVisible = isSchoolItem;

  const handleFormChange = (field, value) => {
    setForm((current) => {
      const next = { ...current, [field]: value };

      if (field === "stage") {
        next.sourceStage = "";
        next.extraPieces = "";
        next.shortagePieces = "";
        next.wastagePieces = "";
        next.orderId = "";
        next.distributorName = "";
        next.retailerName = "";
        next.dispatchDate = "";
        next.machine = "";
      }

      if (field === "item") {
        const item = items.find((entry) => entry._id === value);
        next.brand = item?.brand?._id || item?.brand || "";
        next.category = item?.category?._id || item?.category || "";
        next.quality = "";
        next.remarks = "";
      }

      if (field === "orderId") {
        const order = openOrders.find((entry) => entry._id === value);
        if (order) {
          const remaining = Number(order.quantity) - Number(order.dispatchedQuantity || 0);
          next.brand = order.brand?._id || "";
          next.category = order.category?._id || "";
          next.item = order.item?._id || "";
          next.quality = order.quality?._id || "";
          next.quantity = String(remaining || "");
        } else {
          next.quantity = "";
        }
      }

      return next;
    });
  };

  const resetForm = () => {
    setEditingIndex(null);
    setForm({
      ...initialForm,
      stage: isPrivileged ? "" : effectiveUserStage
    });
    setPageError("");
  };

  const validateCurrentForm = () => {
    // if (!form.stage) return "Stage is required";
    if (!form.item || !form.quality) return "Item and quality are required";
    if (isPackingStage) {
      const boxes = Number(form.quantity || 0);
      const extras = Number(form.extraPieces || 0);
      if (Number.isNaN(boxes) || boxes < 0) return "Quantity (boxes) cannot be negative";
      if (Number.isNaN(extras) || extras < 0 || !Number.isInteger(extras)) {
        return "Extra pieces must be a whole number of pieces";
      }
      for (const [label, raw] of [["Shortage", form.shortagePieces], ["Wastage", form.wastagePieces]]) {
        const value = Number(raw || 0);
        if (Number.isNaN(value) || value < 0 || !Number.isInteger(value)) {
          return `${label} must be a whole number of pieces`;
        }
      }
      if (packedPieces <= 0) return "Enter a quantity in boxes, extra, shortage or wastage pieces";
      if (pressPieces !== null && packedPieces > pressPieces) {
        return `Only ${pressPieces} pieces are available at Press for this item and colour`;
      }
    } else if (!form.quantity || Number(form.quantity) <= 0) {
      return "Quantity must be greater than zero";
    }
    if (form.stage === "Press" && !form.sourceStage) return "Source stage is required for Press";
    if (remarksVisible && !form.remarks.trim()) return "Remarks are required for this school item";
    if (form.stage === "Orders") {
      if (!form.distributorName.trim() || !form.retailerName.trim() || !form.dispatchDate) {
        return "Distributor, retailer, and dispatch date are required for Orders";
      }
    }
    if (form.stage === "Dispatched") {
      if (!form.orderId) return "Order number is required for dispatch";
      if (selectedOrderRemaining !== null && Number(form.quantity) > selectedOrderRemaining) {
        return `Dispatch quantity cannot exceed the remaining order quantity (${selectedOrderRemaining})`;
      }
    }
    return "";
  };

  const handleAddToList = () => {
    const error = validateCurrentForm();
    if (error) {
      setPageError(error);
      return;
    }

    const item = items.find((entry) => entry._id === form.item);
    const brand = item?.brand || null;
    const category = item?.category || null;
    const quality = qualityOptions.find((entry) => entry._id === form.quality);
    const machine = machineOptions.find((entry) => entry._id === form.machine);

    const newEntry = {
      stage: form.stage,
      sourceStage: form.sourceStage || null,
      machine: form.stage === "Machine" ? form.machine || null : null,
      machineLabel: machine ? `${machine.code}${machine.name ? ` — ${machine.name}` : ""}` : "--",
      brand: brand?._id || form.brand,
      brandName: brand?.name || "--",
      category: category?._id || form.category,
      categoryName: category?.name || "--",
      item: form.item,
      itemName: item?.name || "--",
      quality: form.quality,
      qualityName: quality?.name || "--",
      quantity: Number(form.quantity || 0),
      unit: stageUnit,
      extraPieces: isPackingStage ? Number(form.extraPieces || 0) : 0,
      shortagePieces: isPackingStage ? Number(form.shortagePieces || 0) : 0,
      wastagePieces: isPackingStage ? Number(form.wastagePieces || 0) : 0,
      remarks: form.remarks.trim(),
      totalWeight: "",
      orderDetails:
        form.stage === "Orders"
          ? {
              distributorName: form.distributorName.trim(),
              retailerName: form.retailerName.trim(),
              dispatchDate: form.dispatchDate
            }
          : null,
      orderId: form.stage === "Dispatched" ? form.orderId : null,
      orderNumber: selectedOrder?.orderNumber || null
    };

    setPendingEntries((current) => {
      if (editingIndex !== null) {
        const next = [...current];
        next[editingIndex] = newEntry;
        return next;
      }
      return [...current, newEntry];
    });

    resetForm();
  };
  const handleEditRow = (index) => {
    const row = pendingEntries[index];
    setEditingIndex(index);
    setForm({
      stage: row.stage,
      sourceStage: row.sourceStage || "",
      brand: row.brand,
      category: row.category,
      item: row.item,
      quality: row.quality,
      quantity: String(row.quantity),
      extraPieces: row.extraPieces ? String(row.extraPieces) : "",
      shortagePieces: row.shortagePieces ? String(row.shortagePieces) : "",
      wastagePieces: row.wastagePieces ? String(row.wastagePieces) : "",
      remarks: row.remarks || "",
      distributorName: row.orderDetails?.distributorName || "",
      retailerName: row.orderDetails?.retailerName || "",
      dispatchDate: row.orderDetails?.dispatchDate || "",
      orderId: row.orderId || "",
      machine: row.machine || ""
    });
  };

  const handleSaveList = () => {
    if (!pendingEntries.length) {
      setPageError("Add at least one item to the list before saving");
      return;
    }

    const missingWeight = pendingEntries.find(
      (entry) => entry.stage === "Machine" && (entry.totalWeight === "" || entry.totalWeight == null || Number(entry.totalWeight) <= 0)
    );
    if (missingWeight) {
      setPageError(`Enter the total weight (kg) for ${missingWeight.itemName} (${missingWeight.qualityName}) before saving`);
      return;
    }

    setPendingSavePayload({
      entries: pendingEntries.map((entry) => ({
        stage: entry.stage,
        sourceStage: entry.sourceStage,
        brand: entry.brand,
        category: entry.category,
        item: entry.item,
        quality: entry.quality,
        quantity: entry.quantity,
        extraPieces: entry.extraPieces || 0,
        shortagePieces: entry.shortagePieces || 0,
        wastagePieces: entry.wastagePieces || 0,
        remarks: entry.remarks,
        totalWeight: entry.stage === "Machine" && entry.totalWeight !== "" ? Number(entry.totalWeight) : undefined,
        orderDetails: entry.orderDetails,
        orderId: entry.orderId,
        machine: entry.machine
      }))
    });
  };

  const parseExcelRow = (rawRow, rowIndex) => {
    const stage = form.stage;
    const row = normalizeRow(rawRow);

    if (stage === "Dispatched") {
      const orderNumber = String(getField(row, "Order Number", "Order No", "OrderNumber") || "").trim();
      if (!orderNumber) return { error: "Order Number is required" };

      const order = openOrders.find(
        (entry) => entry.orderNumber.trim().toLowerCase() === orderNumber.toLowerCase()
      );
      if (!order) return { error: `Order "${orderNumber}" not found or already fully dispatched` };

      const remaining = Number(order.quantity) - Number(order.dispatchedQuantity || 0);
      const quantity = Number(getField(row, "Quantity", "Qty"));
      if (!quantity || quantity <= 0) return { error: "Quantity must be greater than zero" };
      if (quantity > remaining) {
        return { error: `Quantity exceeds remaining order quantity (${remaining})` };
      }

      return {
        entry: {
          stage,
          sourceStage: null,
          machine: null,
          machineLabel: "--",
          brand: order.brand?._id || "",
          brandName: order.brand?.name || "--",
          category: order.category?._id || "",
          categoryName: order.category?.name || "--",
          item: order.item?._id || "",
          itemName: order.item?.name || "--",
          quality: order.quality?._id || "",
          qualityName: order.quality?.name || "--",
          quantity,
          unit: getStageUnit(stage),
          extraPieces: 0,
          shortagePieces: 0,
          wastagePieces: 0,
          remarks: "",
          orderDetails: null,
          orderId: order._id,
          orderNumber: order.orderNumber
        }
      };
    }

    const itemName = String(getField(row, "Item Name", "Item") || "").trim();
    const qualityName = String(getField(row, "Color & Size") || "").trim();
    const quantity = Number(getField(row, "Quantity (Boxes)", "Quantity (Dozens)", "Quantity", "Qty") || 0);
    const extraPieces = Number(getField(row, "Extra Pieces", "Extras", "Extra Pcs") || 0);
    const shortagePieces = Number(getField(row, "Shortage Pieces", "Shortage") || 0);
    const wastagePieces = Number(getField(row, "Wastage Pieces", "Wastage") || 0);
    const remarks = String(getField(row, "Remarks", "Note") || "").trim();

    if (!itemName) return { error: "Item Name is required" };
    const item = items.find((entry) => entry.name.trim().toLowerCase() === itemName.toLowerCase());
    if (!item) return { error: `Item "${itemName}" not found` };

    if (!qualityName) return { error: "Color & Size is required" };
    const categoryQualities = item.category?.qualities || [];
    const quality = categoryQualities.find(
      (entry) => entry.name.trim().toLowerCase() === qualityName.toLowerCase()
    );
    if (!quality) return { error: `Color & Size "${qualityName}" is not valid for item "${itemName}"` };

    if (stage === PACKING_STAGE) {
      if (Number.isNaN(quantity) || quantity < 0) return { error: "Quantity (boxes) cannot be negative" };
      if (Number.isNaN(extraPieces) || extraPieces < 0 || !Number.isInteger(extraPieces)) {
        return { error: "Extra Pieces must be a whole number of pieces" };
      }
      for (const [label, value] of [["Shortage Pieces", shortagePieces], ["Wastage Pieces", wastagePieces]]) {
        if (Number.isNaN(value) || value < 0 || !Number.isInteger(value)) {
          return { error: `${label} must be a whole number of pieces` };
        }
      }
      if (quantity <= 0 && extraPieces <= 0 && shortagePieces <= 0 && wastagePieces <= 0) {
        return { error: "Enter a quantity in boxes, extra, shortage or wastage pieces" };
      }
    } else if (!quantity || quantity <= 0) {
      return { error: "Quantity must be greater than zero" };
    }

    let machine = null;
    if (stage === "Machine") {
      const machineCode = String(getField(row, "Machine Code", "Machine") || "").trim();
      if (machineCode) {
        machine = machineOptions.find(
          (entry) => entry.code.trim().toLowerCase() === machineCode.toLowerCase()
        );
        if (!machine) return { error: `Machine "${machineCode}" not found` };
      }
    }

    let sourceStageValue = null;
    if (stage === "Press") {
      const sourceStageRaw = String(getField(row, "Source Stage", "Source") || "").trim();
      if (sourceStageRaw) {
        if (!pressSourceOptions.includes(sourceStageRaw)) {
          return { error: `Source Stage "${sourceStageRaw}" is invalid` };
        }
        sourceStageValue = sourceStageRaw;
      }
    }

    if (item.category?.forSchool && ["Machine", "Orders"].includes(stage) && !remarks) {
      return { error: "Remarks are required for this school item" };
    }

    let orderDetails = null;
    if (stage === "Orders") {
      const distributorName = String(getField(row, "Distributor Name", "Distributor") || "").trim();
      const retailerName = String(getField(row, "Retailer Name", "Retailer") || "").trim();
      const dispatchDate = toIsoDate(getField(row, "Dispatch Date", "DispatchDate"));
      if (!distributorName || !retailerName || !dispatchDate) {
        return { error: "Distributor Name, Retailer Name, and Dispatch Date are required for Orders" };
      }
      orderDetails = { distributorName, retailerName, dispatchDate };
    }

    return {
      entry: {
        stage,
        sourceStage: sourceStageValue,
        machine: stage === "Machine" ? machine?._id || null : null,
        machineLabel: machine ? `${machine.code}${machine.name ? ` — ${machine.name}` : ""}` : "--",
        brand: item.brand?._id || item.brand || "",
        brandName: item.brand?.name || "--",
        category: item.category?._id || item.category || "",
        categoryName: item.category?.name || "--",
        item: item._id,
        itemName: item.name,
        quality: quality._id,
        qualityName: quality.name,
        quantity,
        unit: getStageUnit(stage),
        extraPieces: stage === PACKING_STAGE ? extraPieces : 0,
        shortagePieces: stage === PACKING_STAGE ? shortagePieces : 0,
        wastagePieces: stage === PACKING_STAGE ? wastagePieces : 0,
        remarks,
        orderDetails,
        orderId: null,
        orderNumber: null
      }
    };
  };

  const handleExcelUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!form.stage) {
      setUploadErrors(["Select a stage before uploading."]);
      setUploadSummary(null);
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      try {
        const data = new Uint8Array(loadEvent.target.result);
        const workbook = XLSX.read(data, { type: "array", cellDates: true });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

        const errors = [];
        const newEntries = [];

        rows.forEach((row, index) => {
          const result = parseExcelRow(row, index);
          if (result.error) {
            errors.push(`Row ${index + 2}: ${result.error}`);
          } else {
            newEntries.push(result.entry);
          }
        });

        if (newEntries.length) {
          setPendingEntries((current) => [...current, ...newEntries]);
        }
        setUploadErrors(errors);
        setUploadSummary({ total: rows.length, added: newEntries.length, failed: errors.length });
      } catch (error) {
        setUploadErrors(["Unable to read the Excel file. Please use the provided template."]);
        setUploadSummary(null);
      }
    };
    reader.readAsArrayBuffer(file);
    event.target.value = "";
  };

  const downloadTemplate = () => {
    const stage = form.stage || "Machine";
    const headers = STAGE_TEMPLATE_COLUMNS[stage] || STAGE_TEMPLATE_COLUMNS.Machine;
    const sample = STAGE_TEMPLATE_SAMPLE[stage] || STAGE_TEMPLATE_SAMPLE.Machine;
    const worksheet = XLSX.utils.aoa_to_sheet([headers, sample]);
    worksheet["!cols"] = headers.map(() => ({ wch: 22 }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Template");
    XLSX.writeFile(workbook, `items-list-template-${stage.replace(/\s+/g, "-").toLowerCase()}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-[color:var(--accent)]/15 text-[color:var(--accent)]">
            <PackageSearch className="h-7 w-7" />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Items List
            </p>
            <h2 className="mt-2 text-3xl font-semibold text-[color:var(--text-strong)]">
              Record stock movement
            </h2>
            <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">
              Pick an item, its quality and quantity, then build a working list before saving it to the
              selected stage.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg">
        <h3 className="text-xl font-semibold text-[color:var(--text-strong)]">Add To Working List</h3>
        <div className="fill-state mt-5 grid gap-4 lg:grid-cols-4">
          {/* <select
            className="app-input"
            required
            value={form.stage}
            onChange={(event) => handleFormChange("stage", event.target.value)}
            disabled={!isPrivileged && Boolean(effectiveUserStage)}
            // disabled={!isPrivileged && Boolean(effectiveUserStage) && !isPressUser}
          >
            <option value="">Select stage</option>
            {stageOptions.map((stage) => (
              <option key={stage} value={stage}>{stage}</option>
            ))}
          </select> */}
          <select
            className="app-input"
            required
            value={form.stage}
            onChange={(event) => handleFormChange("stage", event.target.value)}
            disabled={!isPrivileged && Boolean(effectiveUserStage)}
          >
            {!isPrivileged && effectiveUserStage ? (
              <option value={effectiveUserStage}>{effectiveUserStage}</option>
            ) : (
              <option value="">Select stage</option>
            )}

            {stageOptions.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>

          {form.stage === "Press" ? (
            <select
              className="app-input"
              required
              value={form.sourceStage}
              onChange={(event) => handleFormChange("sourceStage", event.target.value)}
            >
              <option value="">Select source stage</option>
              {pressSourceOptions.map((stage) => (
                <option key={stage} value={stage}>{stage}</option>
              ))}
            </select>
          ) : null}

          {form.stage === "Machine" ? (
            <select
              className="app-input"
              required
              value={form.machine}
              onChange={(event) => handleFormChange("machine", event.target.value)}
            >
              <option value="">Select machine (optional)</option>
              {machineOptions.map((machine) => (
                <option key={machine._id} value={machine._id}>
                  {machine.code}{machine.name ? ` — ${machine.name}` : ""}
                </option>
              ))}
            </select>
          ) : null}

          {form.stage === "Dispatched" ? (
            <select
              className="app-input lg:col-span-3"
              required
              value={form.orderId}
              onChange={(event) => handleFormChange("orderId", event.target.value)}
            >
              <option value="">Select order number</option>
              {openOrders.map((order) => {
                const remaining = Number(order.quantity) - Number(order.dispatchedQuantity || 0);
                return (
                  <option key={order._id} value={order._id}>
                    {order.orderNumber} - {order.item?.name} - {order.quality?.name} - {remaining} remaining
                    {order.dispatchedQuantity ? ` (of ${order.quantity})` : ""}
                  </option>
                );
              })}
            </select>
          ) : null}

          <select
            className="app-input"
            required
            value={form.item}
            onChange={(event) => handleFormChange("item", event.target.value)}
            disabled={isDispatchStageLocked}
          >
            <option value="">Select item</option>
            {items.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
                {item.brand?.name ? ` · ${item.brand.name}` : ""}
                {item.category?.name ? ` / ${item.category.name}` : ""}
              </option>
            ))}
          </select>

          {selectedItem ? (
            <div className="rounded-[22px] border border-white/10 bg-white/[0.04] px-4 py-4 text-sm text-[color:var(--text-soft)]">
              <span className="font-semibold text-[color:var(--text-strong)]">
                {selectedItem.brand?.name || "--"}
              </span>{" "}
              / {selectedItem.category?.name || "--"}
            </div>
          ) : null}

          <select
            className="app-input"
            required
            value={form.quality}
            onChange={(event) => handleFormChange("quality", event.target.value)}
            disabled={isDispatchStageLocked}
          >
            <option value="">Select Color & Size</option>
            {qualityOptions.map((quality) => (
              <option key={quality._id} value={quality._id}>{quality.name}</option>
            ))}
          </select>

          <input
            type="number"
            min={isPackingStage ? "0" : "1"}
            step={isPackingStage ? "0.1" : "1"}
            max={form.stage === "Dispatched" && selectedOrderRemaining !== null ? selectedOrderRemaining : undefined}
            className="app-input"
            placeholder={getQuantityLabel(form.stage)}
            required={!isPackingStage}
            value={form.quantity}
            onChange={(event) => handleFormChange("quantity", event.target.value)}
          />

          {isPackingStage ? (
            <input
              type="number"
              min="0"
              step="1"
              className="app-input"
              placeholder="Extra Pieces"
              value={form.extraPieces}
              onChange={(event) => handleFormChange("extraPieces", event.target.value)}
            />
          ) : null}

          {isPackingStage ? (
            <input
              type="number"
              min="0"
              step="1"
              className="app-input"
              placeholder="Shortage (Pieces)"
              value={form.shortagePieces}
              onChange={(event) => handleFormChange("shortagePieces", event.target.value)}
            />
          ) : null}

          {isPackingStage ? (
            <input
              type="number"
              min="0"
              step="1"
              className="app-input"
              placeholder="Wastage (Pieces)"
              value={form.wastagePieces}
              onChange={(event) => handleFormChange("wastagePieces", event.target.value)}
            />
          ) : null}

          {isPackingStage ? (
            <div className="lg:col-span-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[24px] border border-[color:var(--accent)]/30 bg-[color:var(--accent)]/10 px-5 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                    This entry accounts for
                  </p>
                  <p className="mt-1 text-3xl font-bold text-[color:var(--accent)]">
                    {packedPieces}{" "}
                    <span className="text-base font-semibold">piece{packedPieces === 1 ? "" : "s"}</span>
                  </p>
                  <p className="mt-1 text-xs text-[color:var(--text-soft)]">
                    Boxes × {PIECES_PER_BOX} + extra + shortage + wastage
                  </p>
                </div>

                <div
                  className={`rounded-[24px] border px-5 py-4 ${
                    pressPieces !== null && packedPieces > pressPieces
                      ? "border-[color:var(--danger)]/40 bg-[color:var(--danger)]/10"
                      : "border-white/10 bg-white/[0.04]"
                  }`}
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                    Press balance (this item &amp; colour)
                  </p>
                  {pressPieces !== null ? (
                    <>
                      <p className="mt-1 text-3xl font-bold text-[color:var(--text-strong)]">
                        {Math.floor(pressPieces / PIECES_PER_DOZEN)}{" "}
                        <span className="text-base font-semibold">
                          dozen{pressPieces % PIECES_PER_DOZEN ? ` ${pressPieces % PIECES_PER_DOZEN} pcs` : ""}
                        </span>{" "}
                        <span className="text-base font-medium text-[color:var(--text-soft)]">({pressPieces} pieces)</span>
                      </p>
                      <p
                        className={`mt-1 text-xs ${
                          packedPieces > pressPieces ? "font-semibold text-[color:var(--danger)]" : "text-[color:var(--text-soft)]"
                        }`}
                      >
                        {packedPieces > pressPieces
                          ? `Exceeds Press balance by ${packedPieces - pressPieces} pieces`
                          : `${pressPieces - packedPieces} pieces will remain in Press`}
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-[color:var(--text-soft)]">Select an item and colour to see it.</p>
                  )}
                </div>
              </div>

              <p className="flex items-start gap-2 px-1 text-xs text-[color:var(--text-soft)]">
                <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
                Recorded in boxes of {PIECES_PER_BOX} pieces plus loose extra pieces; shortage and wastage are in pieces.
                Only the accounted pieces are deducted from Press — the rest stays there.
              </p>
            </div>
          ) : null}

          {form.stage === "Orders" ? (
            <>
              <input
                className="app-input"
                placeholder="Distributor Name"
                required
                value={form.distributorName}
                onChange={(event) => handleFormChange("distributorName", event.target.value)}
              />
              <input
                className="app-input"
                placeholder="Retailer Name"
                required
                value={form.retailerName}
                onChange={(event) => handleFormChange("retailerName", event.target.value)}
              />
              <input
                type="date"
                className="app-input"
                required
                value={form.dispatchDate}
                onChange={(event) => handleFormChange("dispatchDate", event.target.value)}
              />
            </>
          ) : null}

          {isSchoolItem ? (
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-start gap-3 rounded-[22px] border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
                <Info className="mt-0.5 h-5 w-5 flex-shrink-0" />
                <p>
                  This is a <span className="font-semibold">School</span> category item. Record the special
                  instructions in the note below so every stage knows what to do.
                </p>
              </div>
              <textarea
                className="app-input min-h-[120px] w-full resize-y py-4"
                placeholder="Special note for this school item..."
                required
                value={form.remarks}
                onChange={(event) => handleFormChange("remarks", event.target.value)}
              />
            </div>
          ) : null}
        </div>

        {pageError ? (
          <div className="mt-4 rounded-[20px] border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 px-4 py-3 text-sm text-[color:var(--danger)]">
            {pageError}
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={handleAddToList} className="app-button-primary gap-2">
            <Plus className="h-4 w-4" />
            {editingIndex !== null ? "Update Row" : "Add To List"}
          </button>
          <button
            type="button"
            onClick={resetForm}
            className="rounded-[22px] border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-[color:var(--text-soft)] transition hover:bg-white/10"
          >
            Clear Form
          </button>
        </div>
      </section>

      {isPrivileged && form.stage ? (
        <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xl font-semibold text-[color:var(--text-strong)]">Bulk Upload (Excel)</h3>
              <p className="mt-1 text-sm text-[color:var(--text-soft)]">
                Download the template for the <span className="font-semibold text-[color:var(--text-strong)]">{form.stage}</span> stage,
                fill it in, then upload it here. Rows are validated and appended to the working list below —
                nothing is saved until you click Save List.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={downloadTemplate} className="rounded-[22px] border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-[color:var(--text-soft)] transition hover:bg-white/10 gap-2 inline-flex items-center">
                <Download className="h-4 w-4" />
                Download Template
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="app-button-primary gap-2"
              >
                <Upload className="h-4 w-4" />
                Upload Excel
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleExcelUpload}
              />
            </div>
          </div>

          {uploadSummary ? (
            <div className="mt-4 rounded-[20px] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-[color:var(--text-soft)]">
              Processed {uploadSummary.total} row{uploadSummary.total === 1 ? "" : "s"}: {uploadSummary.added} added to
              the working list, {uploadSummary.failed} failed.
            </div>
          ) : null}

          {uploadErrors.length ? (
            <div className="mt-4 rounded-[20px] border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 px-4 py-3 text-sm text-[color:var(--danger)]">
              <div className="mb-2 flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                {uploadErrors.length} row{uploadErrors.length === 1 ? "" : "s"} could not be added
              </div>
              <ul className="list-inside list-disc space-y-1">
                {uploadErrors.map((message, index) => (
                  <li key={index}>{message}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-xl font-semibold text-[color:var(--text-strong)]">Working List</h3>
            <p className="mt-1 text-sm text-[color:var(--text-soft)]">
              Review and modify before saving to the database.
            </p>
          </div>
          <button type="button" onClick={handleSaveList} disabled={saveListMutation.isLoading} className="app-button-primary gap-2">
            {saveListMutation.isLoading ? <span className="spinner spinner-sm" /> : <Save className="h-4 w-4" />}
            {saveListMutation.isLoading ? "Saving..." : "Save List"}
          </button>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-white/5 text-left text-[color:var(--text-soft)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Stage</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Brand</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Item</th>
                <th className="px-4 py-3 font-semibold">Color & Size</th>
                <th className="px-4 py-3 font-semibold">Machine</th>
                <th className="px-4 py-3 font-semibold">Quantity</th>
                <th className="px-4 py-3 font-semibold">Extra Pcs</th>
                <th className="px-4 py-3 font-semibold">Shortage Pcs</th>
                <th className="px-4 py-3 font-semibold">Wastage Pcs</th>
                <th className="px-4 py-3 font-semibold">Total Weight (kg) <span className="text-[color:var(--danger)]">*</span></th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {pendingEntries.map((entry, index) => (
                <tr key={`${entry.item}-${entry.quality}-${index}`} className="bg-white/[0.02]">
                  <td className="px-4 py-3 text-[color:var(--text-strong)]">{entry.stage}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{entry.sourceStage || "--"}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{entry.brandName}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{entry.categoryName}</td>
                  <td className="px-4 py-3 text-[color:var(--text-strong)]">{entry.itemName}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{entry.qualityName}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{entry.machineLabel || "--"}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">
                    {entry.quantity} {getStageUnitLabel(entry.stage).toLowerCase()}
                  </td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">
                    {entry.stage === PACKING_STAGE ? entry.extraPieces || 0 : "--"}
                  </td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">
                    {entry.stage === PACKING_STAGE ? entry.shortagePieces || 0 : "--"}
                  </td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">
                    {entry.stage === PACKING_STAGE ? entry.wastagePieces || 0 : "--"}
                  </td>
                  <td className="px-4 py-3">
                    {entry.stage === "Machine" ? (
                      <div>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="app-input w-40"
                          style={{
                            border: `2px solid ${
                              entry.totalWeight === "" || entry.totalWeight == null || Number(entry.totalWeight) <= 0
                                ? "#9ca3af"
                                : "#16a34a"
                            }`,
                            background: "#ffffff",
                            color: "#0f172a"
                          }}
                          placeholder="Enter weight (kg)"
                          required
                          value={entry.totalWeight ?? ""}
                          onChange={(event) =>
                            setPendingEntries((current) =>
                              current.map((row, rowIndex) =>
                                rowIndex === index ? { ...row, totalWeight: event.target.value } : row
                              )
                            )
                          }
                        />
                        {getExpectedWeightHint(entry) ? (
                          <p className="mt-1 text-xs text-[color:var(--text-soft)]">{getExpectedWeightHint(entry)}</p>
                        ) : null}
                      </div>
                    ) : (
                      "--"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleEditRow(index)} className="rounded-2xl border border-white/10 p-2 text-[color:var(--text-soft)] hover:bg-white/10">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingEntries((current) => current.filter((_, rowIndex) => rowIndex !== index))}
                        className="rounded-2xl border border-[color:var(--danger)]/30 p-2 text-[color:var(--danger)] hover:bg-[color:var(--danger)]/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!pendingEntries.length ? (
                <tr>
                  <td colSpan="10" className="px-4 py-10 text-center text-[color:var(--text-soft)]">
                    No items added to the working list yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {form.stage === "Dispatched" && selectedOrder ? (
        <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg">
          <h3 className="text-xl font-semibold text-[color:var(--text-strong)]">Selected Order</h3>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[22px] border border-white/10 bg-white/[0.04] p-4 text-sm text-[color:var(--text-soft)]">
              <p className="font-semibold text-[color:var(--text-strong)]">Order Number</p>
              <p className="mt-2">{selectedOrder.orderNumber}</p>
            </div>
            <div className="rounded-[22px] border border-white/10 bg-white/[0.04] p-4 text-sm text-[color:var(--text-soft)]">
              <p className="font-semibold text-[color:var(--text-strong)]">Booked By</p>
              <p className="mt-2">{selectedOrder.bookedByName}</p>
            </div>
            <div className="rounded-[22px] border border-white/10 bg-white/[0.04] p-4 text-sm text-[color:var(--text-soft)]">
              <p className="font-semibold text-[color:var(--text-strong)]">Order Punch Time</p>
              <p className="mt-2">{formatDateTime(selectedOrder.orderPunchTime)}</p>
            </div>
            <div className="rounded-[22px] border border-white/10 bg-white/[0.04] p-4 text-sm text-[color:var(--text-soft)]">
              <p className="font-semibold text-[color:var(--text-strong)]">Dispatch Date</p>
              <p className="mt-2">{formatDate(selectedOrder.dispatchDate)}</p>
            </div>
            <div className="rounded-[22px] border border-white/10 bg-white/[0.04] p-4 text-sm text-[color:var(--text-soft)]">
              <p className="font-semibold text-[color:var(--text-strong)]">Ordered Qty</p>
              <p className="mt-2">{selectedOrder.quantity}</p>
            </div>
            <div className="rounded-[22px] border border-white/10 bg-white/[0.04] p-4 text-sm text-[color:var(--text-soft)]">
              <p className="font-semibold text-[color:var(--text-strong)]">Dispatched So Far</p>
              <p className="mt-2">{selectedOrder.dispatchedQuantity || 0}</p>
            </div>
            <div className="rounded-[22px] border border-white/10 bg-white/[0.04] p-4 text-sm text-[color:var(--text-soft)]">
              <p className="font-semibold text-[color:var(--text-strong)]">Remaining To Dispatch</p>
              <p className="mt-2 font-semibold text-[color:var(--text-strong)]">{selectedOrderRemaining}</p>
            </div>
          </div>
        </section>
      ) : null}
      <ConfirmModal
        open={Boolean(pendingSavePayload)}
        icon={Save}
        title="Save this list?"
        message={`${pendingEntries.length} record${pendingEntries.length === 1 ? "" : "s"} will be saved and stock balances will be updated.`}
        confirmLabel="Save list"
        loading={saveListMutation.isLoading}
        onCancel={() => setPendingSavePayload(null)}
        onConfirm={() => saveListMutation.mutate(pendingSavePayload)}
      />
    </div>
  );
}

export default ItemsListPage;
