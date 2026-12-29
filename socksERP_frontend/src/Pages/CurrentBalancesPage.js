import React, { useContext, useMemo, useState } from "react";
import { ChevronRight, Download, Search, X } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useQuery } from "react-query";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";
import { exportBalanceMatrix, formatDate } from "../utils/balanceHelpers";
import ItemFlowModal from "../Components/ItemFlowModal";

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function CurrentBalancesPage() {
  const axiosInstance = useAxiosInstance();
  const { user: rawUser } = useContext(AppContext);
  const user = getCurrentUser(rawUser);
  const canView = ["Admin", "Manager"].includes(user?.role);

  const [flowTarget, setFlowTarget] = useState(null);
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
              className="filter-clear"
            >
              <X className="h-4 w-4" />
              Clear Filters
            </button>
          </div>
        </div>

        {(() => {
          const labels = {
            search: "Search",
            quality: "Color & Size",
            stage: "Stage",
            brand: "Brand",
            category: "Category",
            startDate: "From",
            endDate: "To"
          };
          const active = Object.keys(labels).filter((key) => filters[key]);
          if (!active.length) return null;
          return (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
              <span className="mr-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--text-soft)]">
                Active filters
              </span>
              {active.map((key) => (
                <span key={key} className="filter-chip">
                  {labels[key]}: {filters[key]}
                  <button
                    type="button"
                    aria-label={`Remove ${labels[key]} filter`}
                    onClick={() =>
                      setFilters((current) => ({ ...current, [key]: "", ...(key === "brand" ? { category: "" } : {}) }))
                    }
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          );
        })()}
      </section>

      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-4 shadow-lg sm:p-6">
        {balancesQuery.isLoading ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            <span className="inline-flex items-center gap-3"><span className="spinner" />Loading current balances...</span>
          </div>
        ) : null}

        {!balancesQuery.isLoading &&
        !groupedBalances.length ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            No balance records found for the selected filters.
          </div>
        ) : null}

        {!balancesQuery.isLoading &&
          groupedBalances.map((group) => {
            const groupTotal = group.items.reduce((sum, item) => sum + item.total, 0);
            return (
              <div
                key={`${group.brand}-${group.category}`}
                className="mb-6 overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.02] last:mb-0"
              >
                <div className="flex flex-col gap-2 border-b border-white/10 bg-gradient-to-r from-[color:var(--accent)]/10 to-transparent px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                      Brand / Category
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-[color:var(--text-strong)]">
                      {group.brand} <span className="text-[color:var(--text-soft)]">/</span> {group.category}
                    </h3>
                  </div>
                  <div className="flex gap-2">
                    <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                      {group.items.length} item{group.items.length === 1 ? "" : "s"}
                    </span>
                    <span className="rounded-full bg-[color:var(--accent)]/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                      Total {groupTotal}
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="sticky top-0 bg-[color:var(--panel)] text-left text-xs uppercase tracking-[0.14em] text-[color:var(--text-soft)]">
                      <tr className="border-b border-white/10">
                        <th className="px-5 py-3 font-semibold">Item</th>
                        {qualityColumns.map((quality) => (
                          <th key={quality} className="px-4 py-3 text-center font-semibold">
                            {quality}
                          </th>
                        ))}
                        <th className="px-4 py-3 text-center font-semibold">Total</th>
                        <th className="px-4 py-3 font-semibold">Last Updated</th>
                        <th className="w-10 px-2 py-3" />
                      </tr>
                    </thead>
                    <tbody>
                      {group.items.map((item) => {
                        const openFlow = (qualityId = "") =>
                          setFlowTarget({
                            itemId: item.itemId,
                            itemName: item.itemName,
                            brandName: group.brand,
                            categoryName: group.category,
                            qualityId
                          });
                        return (
                          <tr
                            key={item.itemId}
                            onClick={() => openFlow()}
                            title="Click to see this item's distribution flow"
                            className="group cursor-pointer border-b border-white/5 transition last:border-b-0 odd:bg-white/[0.015] hover:bg-[color:var(--accent)]/10"
                          >
                            <td className="px-5 py-4 font-semibold text-[color:var(--text-strong)]">
                              {item.itemName}
                            </td>
                            {qualityColumns.map((quality) => {
                              const value = item.quantities[quality] || 0;
                              return (
                                <td key={quality} className="px-4 py-4 text-center">
                                  {value ? (
                                    <span
                                      className={`inline-block min-w-[3rem] rounded-full px-3 py-1 text-sm font-semibold ${
                                        value < 0
                                          ? "bg-[color:var(--danger)]/15 text-[color:var(--danger)]"
                                          : "bg-[color:var(--accent)]/15 text-[color:var(--accent)]"
                                      }`}
                                    >
                                      {value}
                                    </span>
                                  ) : (
                                    <span className="text-[color:var(--text-soft)] opacity-40">–</span>
                                  )}
                                </td>
                              );
                            })}
                            <td className="px-4 py-4 text-center text-base font-bold text-[color:var(--text-strong)]">
                              {item.total}
                            </td>
                            <td className="px-4 py-4 text-[color:var(--text-soft)]">{formatDate(item.updatedAt)}</td>
                            <td className="px-2 py-4 text-[color:var(--text-soft)] transition group-hover:translate-x-0.5 group-hover:text-[color:var(--accent)]">
                              <ChevronRight className="h-5 w-5" />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}

        {!balancesQuery.isLoading && groupedBalances.length ? (
          <p className="mt-4 text-center text-xs text-[color:var(--text-soft)]">
            Tip: click any row to see how that item moved through the stages.
          </p>
        ) : null}
      </section>

      {flowTarget ? (
        <ItemFlowModal
          itemId={flowTarget.itemId}
          itemName={flowTarget.itemName}
          brandName={flowTarget.brandName}
          categoryName={flowTarget.categoryName}
          initialQualityId={flowTarget.qualityId}
          onClose={() => setFlowTarget(null)}
        />
      ) : null}
    </div>
  );
}

export default CurrentBalancesPage;
