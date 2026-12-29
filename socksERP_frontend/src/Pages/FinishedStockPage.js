import React, { useContext, useMemo, useState } from "react";
import { Download, PackageCheck, Search } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useQuery } from "react-query";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";
import {
  exportBalanceMatrix,
  formatDate,
  getBrandOptions,
  getCategoryOptions,
  getQualityColumns,
  groupBalances
} from "../utils/balanceHelpers";

const TABS = [
  {
    key: "stock",
    label: "Stock",
    valueKey: "quantity",
    unitLabel: "boxes",
    title: "Finished Stock",
    sheetName: "Finished Stock",
    fileName: "finished-stock.xlsx",
    description:
      "On-hand quantity at the Finished Stock stage, per item and colour, grouped by brand and category. Quantity is in boxes (10 pieces per box)."
  },
  {
    key: "extra",
    label: "Extra Pieces",
    valueKey: "extraPieces",
    unitLabel: "pieces",
    title: "Finished Stock — Extra Pieces",
    sheetName: "Extra Pieces",
    fileName: "finished-stock-extra-pieces.xlsx",
    description:
      "Loose pieces recorded alongside the boxes at packing time — pieces that did not make up a full box of 10."
  },
  {
    key: "wastage",
    label: "Wastage Pieces",
    valueKey: "wastagePieces",
    unitLabel: "pieces",
    title: "Finished Stock — Wastage Pieces",
    sheetName: "Wastage Pieces",
    fileName: "finished-stock-wastage-pieces.xlsx",
    description:
      "Wastage pieces recorded when the item was packed into Finished Stock."
  },
  {
    key: "shortage",
    label: "Shortage Pieces",
    valueKey: "shortagePieces",
    unitLabel: "pieces",
    title: "Finished Stock — Shortage Pieces",
    sheetName: "Shortage Pieces",
    fileName: "finished-stock-shortage-pieces.xlsx",
    description: "Shortage pieces recorded when the item was packed into Finished Stock."
  }
];

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function FinishedStockPage() {
  const axiosInstance = useAxiosInstance();
  const { user: rawUser } = useContext(AppContext);
  const user = getCurrentUser(rawUser);
  const canView = ["Admin", "Manager"].includes(user?.role);

  const [activeTab, setActiveTab] = useState("stock");
  const tab = TABS.find((entry) => entry.key === activeTab) || TABS[0];

  const [filters, setFilters] = useState({
    search: "",
    quality: "",
    brand: "",
    category: "",
    startDate: "",
    endDate: ""
  });

  const balancesQuery = useQuery(
    ["finished-stock-data"],
    () => axiosInstance.get("/api/inventory/balances", { params: { stage: "Finished Stock" } }),
    {
      enabled: canView,
      refetchOnWindowFocus: false
    }
  );

  // Only balances sitting at the Finished Stock stage — not the whole flow.
  const balances = useMemo(() => balancesQuery.data?.data?.data || [], [balancesQuery.data]);

  const qualityColumns = useMemo(() => getQualityColumns(balances), [balances]);
  const brandOptions = useMemo(() => getBrandOptions(balances), [balances]);
  const categoryOptions = useMemo(() => getCategoryOptions(balances, filters.brand), [balances, filters.brand]);

  const filteredBalances = useMemo(() => {
    return balances.filter((entry) => {
      const query = filters.search.trim().toLowerCase();
      const values = [entry.item?.name, entry.item?.brand?.name, entry.item?.category?.name, entry.quality?.name]
        .filter(Boolean)
        .map((value) => value.toLowerCase());
      const matchesSearch = !query || values.some((value) => value.includes(query));
      const matchesQuality = !filters.quality || entry.quality?.name === filters.quality;
      const matchesBrand = !filters.brand || entry.item?.brand?.name === filters.brand;
      const matchesCategory = !filters.category || entry.item?.category?.name === filters.category;
      const updatedAt = entry.updatedAt ? new Date(entry.updatedAt) : null;
      const matchesStart = !filters.startDate || (updatedAt && updatedAt >= new Date(filters.startDate));
      const matchesEnd =
        !filters.endDate || (updatedAt && updatedAt <= new Date(`${filters.endDate}T23:59:59.999`));

      return matchesSearch && matchesQuality && matchesBrand && matchesCategory && matchesStart && matchesEnd;
    });
  }, [balances, filters]);

  // The extra/wastage tabs only make sense for rows that actually carry pieces.
  const tabBalances = useMemo(() => {
    if (tab.valueKey === "quantity") return filteredBalances;
    return filteredBalances.filter((entry) => Number(entry[tab.valueKey] || 0) !== 0);
  }, [filteredBalances, tab.valueKey]);

  const groupedBalances = useMemo(
    () => groupBalances(tabBalances, { valueKey: tab.valueKey }),
    [tabBalances, tab.valueKey]
  );

  const exportToExcel = () => {
    exportBalanceMatrix({
      title: `${tab.title} — Brand / Category`,
      groups: groupedBalances,
      qualityColumns,
      sheetName: tab.sheetName,
      fileName: tab.fileName,
      includeLastUpdated: false
    });
  };

  const resetFilters = () => {
    setFilters({ search: "", quality: "", brand: "", category: "", startDate: "", endDate: "" });
  };

  if (!canView) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-[color:var(--accent)]/15 text-[color:var(--accent)]">
              <PackageCheck className="h-7 w-7" />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                Finished Stock
              </p>
              <h2 className="mt-2 text-3xl font-semibold text-[color:var(--text-strong)]">
                {tab.label} <span className="text-[color:var(--text-soft)]">({tab.unitLabel})</span>
              </h2>
              <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">{tab.description}</p>
            </div>
          </div>

          <button type="button" onClick={exportToExcel} className="app-button-primary gap-2">
            <Download className="h-4 w-4" />
            Export Excel
          </button>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {TABS.map((entry) => (
            <button
              key={entry.key}
              type="button"
              onClick={() => setActiveTab(entry.key)}
              className={`rounded-[22px] border px-5 py-2.5 text-sm font-semibold transition ${
                entry.key === activeTab
                  ? "border-[color:var(--accent)]/40 bg-[color:var(--accent)]/15 text-[color:var(--accent)]"
                  : "border-white/10 bg-white/[0.04] text-[color:var(--text-soft)] hover:bg-white/10"
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-12">
          <div className="xl:col-span-6">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Search Item
            </label>
            <div className="app-input flex items-center gap-3">
              <Search className="h-5 w-5 text-[color:var(--text-soft)]" />
              <input
                type="text"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
                placeholder="Search by item name..."
                className="h-11 w-full bg-transparent text-[color:var(--text-strong)] placeholder:text-[color:var(--text-soft)] focus:outline-none"
              />
            </div>
          </div>

          <div className="xl:col-span-3">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Brand
            </label>
            <select
              className="app-input"
              value={filters.brand}
              onChange={(event) => setFilters((current) => ({ ...current, brand: event.target.value, category: "" }))}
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

          <div className="xl:col-span-3">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Color & Size
            </label>
            <select
              className="app-input"
              value={filters.quality}
              onChange={(event) => setFilters((current) => ({ ...current, quality: event.target.value }))}
            >
              <option value="">All Color & Sizes</option>
              {qualityColumns.map((quality) => (
                <option key={quality} value={quality}>
                  {quality}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-3">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Start Date
            </label>
            <input
              type="date"
              className="app-input"
              value={filters.startDate}
              onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))}
            />
          </div>

          <div className="xl:col-span-3">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              End Date
            </label>
            <input
              type="date"
              className="app-input"
              value={filters.endDate}
              onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))}
            />
          </div>

          <div className="xl:col-span-3 flex items-end">
            <button
              type="button"
              onClick={resetFilters}
              className="filter-clear"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-4 shadow-lg sm:p-6">
        {balancesQuery.isLoading ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            <span className="inline-flex items-center gap-3"><span className="spinner" />Loading {tab.label.toLowerCase()}...</span>
          </div>
        ) : null}

        {!balancesQuery.isLoading && !groupedBalances.length ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            No {tab.label.toLowerCase()} records found for the selected filters.
          </div>
        ) : null}

        {!balancesQuery.isLoading &&
          groupedBalances.map((group) => (
            <div
              key={`${group.brand}-${group.category}`}
              className="mb-6 overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.02] last:mb-0"
            >
              <div className="flex flex-col gap-2 border-b border-white/10 bg-white/[0.04] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                    Brand / Category
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-[color:var(--text-strong)]">
                    {group.brand} / {group.category}
                  </h3>
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                  {group.items.length} item{group.items.length === 1 ? "" : "s"}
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
                      <th className="px-4 py-3 font-semibold">Total ({tab.unitLabel})</th>
                      <th className="px-4 py-3 font-semibold">Last Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {group.items.map((item) => (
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
      </section>
    </div>
  );
}

export default FinishedStockPage;
