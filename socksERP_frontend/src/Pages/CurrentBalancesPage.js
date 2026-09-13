import React, { useContext, useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useQuery } from "react-query";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";
import { exportBalanceMatrix, formatDate } from "../utils/balanceHelpers";

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function CurrentBalancesPage() {
  const axiosInstance = useAxiosInstance();
  const { user: rawUser } = useContext(AppContext);
  const user = getCurrentUser(rawUser);
  const canView = ["Admin", "Manager"].includes(user?.role);

  const [filters, setFilters] = useState({
    search: "",
    quality: "",
    stage: "",
    brand: "",
    category: "",
    startDate: "",
    endDate: ""
  });

  const processFlowQuery = useQuery(["balances-flow"], () => axiosInstance.get("/api/process-flow"), {
    refetchOnWindowFocus: false
  });
  const balancesQuery = useQuery(["balances-data"], () => axiosInstance.get("/api/inventory/balances"), {
    enabled: canView,
    refetchOnWindowFocus: false
  });

  const flowStages = useMemo(() => processFlowQuery.data?.data?.data?.stages || [], [processFlowQuery.data]);
  const balances = useMemo(() => balancesQuery.data?.data?.data || [], [balancesQuery.data]);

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
        entry.stage
      ]
        .filter(Boolean)
        .map((value) => value.toLowerCase());
      const matchesSearch = !query || values.some((value) => value.includes(query));
      const matchesQuality = !filters.quality || entry.quality?.name === filters.quality;
      const matchesStage = !filters.stage || entry.stage === filters.stage;
      const matchesBrand = !filters.brand || entry.item?.brand?.name === filters.brand;
      const matchesCategory = !filters.category || entry.item?.category?.name === filters.category;
      const updatedAt = entry.updatedAt ? new Date(entry.updatedAt) : null;
      const matchesStart = !filters.startDate || (updatedAt && updatedAt >= new Date(filters.startDate));
      const matchesEnd =
        !filters.endDate ||
        (updatedAt && updatedAt <= new Date(`${filters.endDate}T23:59:59.999`));

      return (
        matchesSearch &&
        matchesQuality &&
        matchesStage &&
        matchesBrand &&
        matchesCategory &&
        matchesStart &&
        matchesEnd
      );
    });
  }, [balances, filters]);

  const groupedBalances = useMemo(() => {
    const groups = new Map();

    filteredBalances.forEach((entry) => {
      const brandName = entry.item?.brand?.name || "--";
      const categoryName = entry.item?.category?.name || "--";
      const groupKey = `${brandName}__${categoryName}`;

      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          brand: brandName,
          category: categoryName,
          items: new Map()
        });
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
      const quantity = Number(entry.quantity || 0);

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
      .sort((a, b) => `${a.brand} ${a.category}`.localeCompare(`${b.brand} ${b.category}`));
  }, [filteredBalances]);

  const exportToExcel = () => {
    const stageLabel = filters.stage || "All Stages";
    exportBalanceMatrix({
      title: `${stageLabel} — Brand / Category`,
      groups: groupedBalances,
      qualityColumns,
      sheetName: "Current Balances",
      fileName: `current-balances-${(filters.stage || "all-stages").replace(/\s+/g, "-").toLowerCase()}.xlsx`,
      includeLastUpdated: true
    });
  };

  const resetFilters = () => {
    setFilters({
      search: "",
      quality: "",
      stage: "",
      brand: "",
      category: "",
      startDate: "",
      endDate: ""
    });
  };

  if (!canView) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Current Balances
            </p>
            <h2 className="mt-2 text-3xl font-semibold text-[color:var(--text-strong)]">
              Stage-wise balance matrix
            </h2>
            <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">
              Select a stage and review grouped balances by brand, category, item, and quality. Records
              with zero quantity are automatically removed from the live balance table. Quantities are in
              dozens (12 pieces) up to Press, and in boxes (10 pieces) from Finished Stock onwards.
            </p>
          </div>

          <button type="button" onClick={exportToExcel} className="app-button-primary gap-2">
            <Download className="h-4 w-4" />
            Export Excel
          </button>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-12">
          <div className="xl:col-span-6">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Search Item
            </label>
            <div className="flex items-center gap-3 rounded-[22px] border border-white/10 bg-white/[0.04] px-4">
              <Search className="h-5 w-5 text-[color:var(--text-soft)]" />
              <input
                type="text"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
                placeholder="Search by item name..."
                className="h-14 w-full bg-transparent text-[color:var(--text-strong)] placeholder:text-[color:var(--text-soft)] focus:outline-none"
              />
            </div>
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
              Stage
            </label>
            <select
              className="app-input"
              value={filters.stage}
              onChange={(event) => setFilters((current) => ({ ...current, stage: event.target.value }))}
            >
              <option value="">All Stages</option>
              {flowStages.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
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
              className="w-full rounded-[22px] border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-[color:var(--text-soft)] transition hover:bg-white/10"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-4 shadow-lg sm:p-6">
        {balancesQuery.isLoading ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            Loading current balances...
          </div>
        ) : null}

        {!balancesQuery.isLoading &&
        !groupedBalances.length ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            No balance records found for the selected filters.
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
                      <th className="px-4 py-3 font-semibold">Total</th>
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

export default CurrentBalancesPage;
