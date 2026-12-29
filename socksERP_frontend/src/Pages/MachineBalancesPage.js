import React, { useContext, useMemo, useState } from "react";
import { AlertTriangle, Download, Search } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useQuery } from "react-query";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";
import { exportBalanceMatrix, exportMachineShortage, formatDate, formatWeight, groupHeading } from "../utils/balanceHelpers";

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

const SHORTAGE_PERIODS = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" }
];

const formatGrams = formatWeight;

function MachineBalancesPage() {
  const axiosInstance = useAxiosInstance();
  const { user: rawUser } = useContext(AppContext);
  const user = getCurrentUser(rawUser);
  const canView = ["Admin", "Manager"].includes(user?.role);

  const [activeTab, setActiveTab] = useState("distribution");
  const [filters, setFilters] = useState({
    search: "",
    brand: "",
    category: "",
    machine: ""
  });
  const [shortageFilters, setShortageFilters] = useState({
    period: "daily",
    date: todayIsoDate()
  });

  const [weightFilters, setWeightFilters] = useState({
    search: "",
    brand: "",
    category: "",
    machine: "",
    startDate: "",
    endDate: ""
  });

  const weightQuery = useQuery(
    ["machine-weight-differences", weightFilters.startDate, weightFilters.endDate],
    () =>
      axiosInstance.get("/api/inventory/machine-weight-differences", {
        params: { startDate: weightFilters.startDate || undefined, endDate: weightFilters.endDate || undefined }
      }),
    { enabled: canView && activeTab === "weight", refetchOnWindowFocus: false }
  );
  const weightRows = useMemo(() => weightQuery.data?.data?.data || [], [weightQuery.data]);
  const filteredWeightRows = useMemo(() => {
    const query = weightFilters.search.trim().toLowerCase();
    return weightRows.filter((row) => {
      const values = [row.item?.name, row.brand?.name, row.category?.name, row.quality?.name, row.machine?.code, row.machine?.name]
        .filter(Boolean)
        .map((value) => value.toLowerCase());
      return (
        (!query || values.some((value) => value.includes(query))) &&
        (!weightFilters.brand || row.brand?.name === weightFilters.brand) &&
        (!weightFilters.category || row.category?.name === weightFilters.category) &&
        (!weightFilters.machine || row.machine?._id === weightFilters.machine)
      );
    });
  }, [weightRows, weightFilters]);
  const weightBrandOptions = useMemo(
    () => Array.from(new Set(weightRows.map((row) => row.brand?.name).filter(Boolean))).sort(),
    [weightRows]
  );
  const weightCategoryOptions = useMemo(
    () =>
      Array.from(
        new Set(
          weightRows
            .filter((row) => !weightFilters.brand || row.brand?.name === weightFilters.brand)
            .map((row) => row.category?.name)
            .filter(Boolean)
        )
      ).sort(),
    [weightRows, weightFilters.brand]
  );

  const balancesQuery = useQuery(
    ["machine-balances-data"],
    () => axiosInstance.get("/api/inventory/balances?stage=Machine"),
    { enabled: canView, refetchOnWindowFocus: false }
  );
  const machinesQuery = useQuery(["machine-balances-machines"], () => axiosInstance.get("/api/machines"), {
    enabled: canView,
    refetchOnWindowFocus: false
  });
  const shortageQuery = useQuery(
    ["machine-production-shortage", shortageFilters.period, shortageFilters.date],
    () =>
      axiosInstance.get(
        `/api/inventory/machine-shortage?period=${shortageFilters.period}&date=${shortageFilters.date}`
      ),
    { enabled: canView && activeTab === "shortage", refetchOnWindowFocus: false }
  );

  const balances = useMemo(() => balancesQuery.data?.data?.data || [], [balancesQuery.data]);
  const machines = useMemo(() => machinesQuery.data?.data?.data || [], [machinesQuery.data]);
  const shortageData = shortageQuery.data?.data?.data;
  const shortageRows = useMemo(() => shortageData?.rows || [], [shortageData]);

  const qualityColumns = useMemo(() => {
    return Array.from(new Set(balances.map((entry) => entry.quality?.name).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [balances]);

  const brandOptions = useMemo(() => {
    return Array.from(new Set(balances.map((entry) => entry.item?.brand?.name).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [balances]);

  const categoryOptions = useMemo(() => {
    return Array.from(
      new Set(
        balances
          .filter((entry) => !filters.brand || entry.item?.brand?.name === filters.brand)
          .map((entry) => entry.item?.category?.name)
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [balances, filters.brand]);

  const filteredBalances = useMemo(() => {
    return balances.filter((entry) => {
      const query = filters.search.trim().toLowerCase();
      const values = [
        entry.item?.name,
        entry.item?.brand?.name,
        entry.item?.category?.name,
        entry.quality?.name,
        entry.machine?.code,
        entry.machine?.name
      ]
        .filter(Boolean)
        .map((value) => value.toLowerCase());
      const matchesSearch = !query || values.some((value) => value.includes(query));
      const matchesBrand = !filters.brand || entry.item?.brand?.name === filters.brand;
      const matchesCategory = !filters.category || entry.item?.category?.name === filters.category;
      const matchesMachine = !filters.machine || (entry.machine?._id || "unassigned") === filters.machine;

      return matchesSearch && matchesBrand && matchesCategory && matchesMachine;
    });
  }, [balances, filters]);

  const machineGroups = useMemo(() => {
    const groups = new Map();

    filteredBalances.forEach((entry) => {
      const machineId = entry.machine?._id || "unassigned";
      const machineLabel = entry.machine
        ? `${entry.machine.code}${entry.machine.name ? ` — ${entry.machine.name}` : ""}`
        : "Unassigned";
      const brandName = entry.item?.brand?.name || "--";
      const categoryName = entry.item?.category?.name || "--";
      const groupKey = `${machineId}__${brandName}__${categoryName}`;

      if (!groups.has(machineId)) {
        groups.set(machineId, { machineId, machineLabel, sections: new Map() });
      }
      const machineGroup = groups.get(machineId);

      if (!machineGroup.sections.has(groupKey)) {
        machineGroup.sections.set(groupKey, {
          stage: machineLabel,
          brand: brandName,
          category: categoryName,
          items: new Map()
        });
      }

      const section = machineGroup.sections.get(groupKey);
      const itemId = entry.item?._id || `${entry.item?.name}-${entry.quality?.name}`;

      if (!section.items.has(itemId)) {
        section.items.set(itemId, {
          itemId,
          itemName: entry.item?.name || "--",
          updatedAt: entry.updatedAt,
          quantities: {},
          total: 0
        });
      }

      const itemRow = section.items.get(itemId);
      const qualityName = entry.quality?.name || "--";
      const quantity = Number(entry.quantity || 0);

      itemRow.quantities[qualityName] = (itemRow.quantities[qualityName] || 0) + quantity;
      itemRow.total += quantity;

      if (!itemRow.updatedAt || new Date(entry.updatedAt) > new Date(itemRow.updatedAt)) {
        itemRow.updatedAt = entry.updatedAt;
      }
    });

    return Array.from(groups.values())
      .map((machineGroup) => ({
        ...machineGroup,
        sections: Array.from(machineGroup.sections.values())
          .map((section) => ({
            ...section,
            items: Array.from(section.items.values()).sort((a, b) => a.itemName.localeCompare(b.itemName))
          }))
          .sort((a, b) => `${a.brand} ${a.category}`.localeCompare(`${b.brand} ${b.category}`))
      }))
      .sort((a, b) => a.machineLabel.localeCompare(b.machineLabel));
  }, [filteredBalances]);

  const exportToExcel = () => {
    const allSections = machineGroups.flatMap((machineGroup) => machineGroup.sections);
    exportBalanceMatrix({
      title: "Machine-wise Stock Distribution",
      groups: allSections,
      qualityColumns,
      sheetName: "Machine Balances",
      fileName: "machine-balances.xlsx",
      includeLastUpdated: true
    });
  };

  const resetFilters = () => {
    setFilters({ search: "", brand: "", category: "", machine: "" });
  };

  const exportShortageToExcel = () => {
    const periodLabel = SHORTAGE_PERIODS.find((entry) => entry.id === shortageFilters.period)?.label || "Daily";
    exportMachineShortage({
      title: `Machine Production Shortage — ${periodLabel} (as of ${shortageFilters.date})`,
      rows: shortageRows,
      sheetName: "Machine Shortage",
      fileName: `machine-shortage-${shortageFilters.period}-${shortageFilters.date}.xlsx`
    });
  };

  if (!canView) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
            Machine
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-[color:var(--text-strong)]">
            Machine production &amp; stock
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">
            Review stock sitting at the Machine stage, or check which machines are falling short of their
            daily production target.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {[
            { id: "distribution", label: "Stock Distribution" },
            { id: "shortage", label: "Production Shortage" },
            { id: "weight", label: "Weight Difference" }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-[20px] px-4 py-3 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? "bg-[color:var(--accent)] text-[color:var(--accent-contrast)]"
                  : "border border-white/10 bg-white/5 text-[color:var(--text-soft)] hover:bg-white/10"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {activeTab === "distribution" ? (
      <>
      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Stock Distribution
            </p>
            <h3 className="mt-2 text-xl font-semibold text-[color:var(--text-strong)]">
              Machine-wise stock distribution
            </h3>
            <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">
              Stock currently sitting at the Machine stage, grouped by machine, then brand and category.
            </p>
          </div>

          <button type="button" onClick={exportToExcel} className="app-button-primary gap-2">
            <Download className="h-4 w-4" />
            Export Excel
          </button>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-12">
          <div className="xl:col-span-4">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Search
            </label>
            <div className="app-input flex items-center gap-3">
              <Search className="h-5 w-5 text-[color:var(--text-soft)]" />
              <input
                type="text"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
                placeholder="Search item, brand, machine..."
                className="h-11 w-full bg-transparent text-[color:var(--text-strong)] placeholder:text-[color:var(--text-soft)] focus:outline-none"
              />
            </div>
          </div>

          <div className="xl:col-span-2">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Machine
            </label>
            <select
              className="app-input"
              value={filters.machine}
              onChange={(event) => setFilters((current) => ({ ...current, machine: event.target.value }))}
            >
              <option value="">All Machines</option>
              {machines.map((machine) => (
                <option key={machine._id} value={machine._id}>
                  {machine.code}{machine.name ? ` — ${machine.name}` : ""}
                </option>
              ))}
              <option value="unassigned">Unassigned</option>
            </select>
          </div>

          <div className="xl:col-span-3">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Brand
            </label>
            <select
              className="app-input"
              value={filters.brand}
              onChange={(event) =>
                setFilters((current) => ({ ...current, brand: event.target.value, category: "" }))
              }
            >
              <option value="">All Brands</option>
              {brandOptions.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-3">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Category
            </label>
            <select
              className="app-input"
              value={filters.category}
              onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
            >
              <option value="">All Categories</option>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-12 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="filter-clear !w-auto px-5"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-4 shadow-lg sm:p-6">
        {balancesQuery.isLoading ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            <span className="inline-flex items-center gap-3"><span className="spinner" />Loading machine balances...</span>
          </div>
        ) : null}

        {!balancesQuery.isLoading && !machineGroups.length ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            No machine-stage stock found for the selected filters.
          </div>
        ) : null}

        {!balancesQuery.isLoading &&
          machineGroups.map((machineGroup) => (
            <div key={machineGroup.machineId} className="mb-8 last:mb-0">
              <div className="mb-3 flex items-center gap-3">
                <span className="rounded-full bg-[color:var(--accent)]/15 px-4 py-2 text-sm font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  {machineGroup.machineLabel}
                </span>
              </div>

              {machineGroup.sections.map((section) => (
                <div
                  key={groupHeading(section)}
                  className="mb-6 overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.02] last:mb-0"
                >
                  <div className="flex flex-col gap-2 border-b border-white/10 bg-white/[0.04] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                        Brand / Category
                      </p>
                      <h3 className="mt-1 text-lg font-semibold text-[color:var(--text-strong)]">
                        {section.brand} / {section.category}
                      </h3>
                    </div>
                    <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                      {section.items.length} item{section.items.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-white/10 text-sm">
                      <thead className="bg-white/5 text-left text-[color:var(--text-soft)]">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Item</th>
                          {qualityColumns.map((quality) => (
                            <th key={quality} className="px-4 py-3 font-semibold">
                              {quality}
                            </th>
                          ))}
                          <th className="px-4 py-3 font-semibold">Total</th>
                          <th className="px-4 py-3 font-semibold">Last Updated</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {section.items.map((item) => (
                          <tr key={item.itemId} className="bg-white/[0.02]">
                            <td className="px-4 py-3 font-medium text-[color:var(--text-strong)]">{item.itemName}</td>
                            {qualityColumns.map((quality) => (
                              <td key={quality} className="px-4 py-3 text-[color:var(--text-soft)]">
                                {item.quantities[quality] || 0}
                              </td>
                            ))}
                            <td className="px-4 py-3 font-semibold text-[color:var(--text-strong)]">{item.total}</td>
                            <td className="px-4 py-3 text-[color:var(--text-soft)]">{formatDate(item.updatedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          ))}
      </section>
      </>
      ) : null}

      {activeTab === "weight" ? (
        <>
          <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Weight Difference
            </p>
            <h3 className="mt-2 text-xl font-semibold text-[color:var(--text-strong)]">
              Stock outside the allowed weight range
            </h3>
            <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">
              Machine records whose total weight differs from the expected weight (weight per dozen × dozens) by more
              than the item's allowed weight difference.
            </p>

            <div className="mt-6 grid gap-4 xl:grid-cols-12">
              <div className="xl:col-span-6">
                <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">Search</label>
                <input
                  className="app-input"
                  placeholder="Search item, brand, machine..."
                  value={weightFilters.search}
                  onChange={(event) => setWeightFilters((current) => ({ ...current, search: event.target.value }))}
                />
              </div>
              <div className="xl:col-span-3">
                <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">Machine</label>
                <select
                  className="app-input"
                  value={weightFilters.machine}
                  onChange={(event) => setWeightFilters((current) => ({ ...current, machine: event.target.value }))}
                >
                  <option value="">All Machines</option>
                  {machines.map((machine) => (
                    <option key={machine._id} value={machine._id}>
                      {machine.code}
                      {machine.name ? ` — ${machine.name}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="xl:col-span-3">
                <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">Brand</label>
                <select
                  className="app-input"
                  value={weightFilters.brand}
                  onChange={(event) => setWeightFilters((current) => ({ ...current, brand: event.target.value, category: "" }))}
                >
                  <option value="">All Brands</option>
                  {weightBrandOptions.map((brand) => (
                    <option key={brand} value={brand}>{brand}</option>
                  ))}
                </select>
              </div>
              <div className="xl:col-span-3">
                <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">Category</label>
                <select
                  className="app-input"
                  value={weightFilters.category}
                  onChange={(event) => setWeightFilters((current) => ({ ...current, category: event.target.value }))}
                >
                  <option value="">All Categories</option>
                  {weightCategoryOptions.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>
              <div className="xl:col-span-3">
                <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">Start Date</label>
                <input
                  type="date"
                  className="app-input"
                  value={weightFilters.startDate}
                  onChange={(event) => setWeightFilters((current) => ({ ...current, startDate: event.target.value }))}
                />
              </div>
              <div className="xl:col-span-3">
                <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">End Date</label>
                <input
                  type="date"
                  className="app-input"
                  value={weightFilters.endDate}
                  onChange={(event) => setWeightFilters((current) => ({ ...current, endDate: event.target.value }))}
                />
              </div>
              <div className="xl:col-span-3 flex items-end">
                <button
                  type="button"
                  onClick={() => setWeightFilters({ search: "", brand: "", category: "", machine: "", startDate: "", endDate: "" })}
                  className="filter-clear"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-4 shadow-lg sm:p-6">
            {weightQuery.isLoading ? (
              <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
                <span className="inline-flex items-center gap-3"><span className="spinner" />Loading weight differences...</span>
              </div>
            ) : !filteredWeightRows.length ? (
              <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
                No weight differences found for the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-white/10 text-sm">
                  <thead className="bg-white/5 text-left text-[color:var(--text-soft)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Machine</th>
                      <th className="px-4 py-3 font-semibold">Brand / Category</th>
                      <th className="px-4 py-3 font-semibold">Item</th>
                      <th className="px-4 py-3 font-semibold">Color & Size</th>
                      <th className="px-4 py-3 font-semibold">Quantity (Dz)</th>
                      <th className="px-4 py-3 font-semibold">Expected Weight</th>
                      <th className="px-4 py-3 font-semibold">Recorded Weight</th>
                      <th className="px-4 py-3 font-semibold">Allowed ±</th>
                      <th className="px-4 py-3 font-semibold">Difference</th>
                      <th className="px-4 py-3 font-semibold">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredWeightRows.map((row, index) => (
                      <tr key={`${row.date}-${index}`} className="bg-white/[0.02]">
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{formatDate(row.date)}</td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">
                          {row.machine ? `${row.machine.code}${row.machine.name ? ` — ${row.machine.name}` : ""}` : "--"}
                        </td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">
                          {row.brand?.name || "--"} / {row.category?.name || "--"}
                        </td>
                        <td className="px-4 py-3 font-medium text-[color:var(--text-strong)]">{row.item?.name || "--"}</td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.quality?.name || "--"}</td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.quantity}</td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{formatGrams(row.expectedWeight)}</td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{formatGrams(row.recordedWeight)}</td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{formatGrams(row.allowedWeightDifference)}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--danger)]/15 px-3 py-1 text-xs font-semibold text-[color:var(--danger)]">
                            <AlertTriangle className="h-3 w-3" />
                            {row.weightDifference > 0 ? "+" : ""}
                            {formatGrams(row.weightDifference)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.recordedBy || "--"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      {activeTab === "shortage" ? (
        <>
          <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                  Production Shortage
                </p>
                <h3 className="mt-2 text-xl font-semibold text-[color:var(--text-strong)]">
                  Machines below their production target
                </h3>
                <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">
                  Compares each machine's recorded output at the Machine stage against its daily target for
                  the selected period.
                </p>
              </div>

              <button type="button" onClick={exportShortageToExcel} className="app-button-primary gap-2">
                <Download className="h-4 w-4" />
                Export Excel
              </button>
            </div>

            <div className="mt-6 grid gap-4 xl:grid-cols-12">
              <div className="xl:col-span-6">
                <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                  Period
                </label>
                <div className="flex flex-wrap gap-2">
                  {SHORTAGE_PERIODS.map((period) => (
                    <button
                      key={period.id}
                      type="button"
                      onClick={() => setShortageFilters((current) => ({ ...current, period: period.id }))}
                      className={`rounded-[18px] px-4 py-3 text-sm font-semibold transition ${
                        shortageFilters.period === period.id
                          ? "bg-[color:var(--accent)] text-[color:var(--accent-contrast)]"
                          : "border border-white/10 bg-white/[0.04] text-[color:var(--text-soft)] hover:bg-white/10"
                      }`}
                    >
                      {period.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="xl:col-span-3">
                <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                  As Of
                </label>
                <input
                  type="date"
                  className="app-input"
                  value={shortageFilters.date}
                  onChange={(event) => setShortageFilters((current) => ({ ...current, date: event.target.value }))}
                />
              </div>
            </div>

            {shortageData ? (
              <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                {shortageData.days} day{shortageData.days === 1 ? "" : "s"} window · {formatDate(shortageData.startDate)} –{" "}
                {formatDate(shortageData.endDate)}
              </p>
            ) : null}
          </section>

          <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-4 shadow-lg sm:p-6">
            {shortageQuery.isLoading ? (
              <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
                <span className="inline-flex items-center gap-3"><span className="spinner" />Loading production shortage...</span>
              </div>
            ) : null}

            {!shortageQuery.isLoading && !shortageRows.length ? (
              <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
                No machines found.
              </div>
            ) : null}

            {!shortageQuery.isLoading && shortageRows.length ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-white/10 text-sm">
                  <thead className="bg-white/5 text-left text-[color:var(--text-soft)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Machine</th>
                      <th className="px-4 py-3 font-semibold">Daily Target</th>
                      <th className="px-4 py-3 font-semibold">Target (Period)</th>
                      <th className="px-4 py-3 font-semibold">Produced</th>
                      <th className="px-4 py-3 font-semibold">Shortage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {shortageRows.map((row) => (
                      <tr key={row.machine?._id} className="bg-white/[0.02]">
                        <td className="px-4 py-3 font-medium text-[color:var(--text-strong)]">
                          {row.machine?.code}
                          {row.machine?.name ? ` — ${row.machine.name}` : ""}
                        </td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.dailyTarget}</td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.target}</td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.produced}</td>
                        <td className="px-4 py-3">
                          {row.shortage > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--danger)]/15 px-3 py-1 text-xs font-semibold text-[color:var(--danger)]">
                              <AlertTriangle className="h-3 w-3" />
                              {row.shortage}
                            </span>
                          ) : (
                            <span className="text-[color:var(--text-soft)]">0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}

export default MachineBalancesPage;
