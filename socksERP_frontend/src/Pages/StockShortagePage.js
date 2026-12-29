import React, { useContext, useMemo, useState } from "react";
import { AlertTriangle, Download, Search } from "lucide-react";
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
  groupBalances,
  groupHeading
} from "../utils/balanceHelpers";

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function StockShortagePage() {
  const axiosInstance = useAxiosInstance();
  const { user: rawUser } = useContext(AppContext);
  const user = getCurrentUser(rawUser);
  const canView = ["Admin", "Manager"].includes(user?.role);

  const [filters, setFilters] = useState({
    search: "",
    stage: "",
    brand: "",
    category: ""
  });

  const balancesQuery = useQuery(["stock-shortage-data"], () => axiosInstance.get("/api/inventory/balances"), {
    enabled: canView,
    refetchOnWindowFocus: false
  });

  // Every balance row (not just individually-negative ones) — an item's
  // shortage only becomes visible once its rows are grouped and summed.
  const balances = useMemo(() => balancesQuery.data?.data?.data || [], [balancesQuery.data]);

  const qualityColumns = useMemo(() => getQualityColumns(balances), [balances]);
  const brandOptions = useMemo(() => getBrandOptions(balances), [balances]);
  const categoryOptions = useMemo(() => getCategoryOptions(balances, filters.brand), [balances, filters.brand]);
  const stageOptions = useMemo(
    () => Array.from(new Set(balances.map((entry) => entry.stage).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [balances]
  );

  const filteredBalances = useMemo(() => {
    return balances.filter((entry) => {
      const query = filters.search.trim().toLowerCase();
      const values = [entry.item?.name, entry.item?.brand?.name, entry.item?.category?.name, entry.quality?.name, entry.stage]
        .filter(Boolean)
        .map((value) => value.toLowerCase());
      const matchesSearch = !query || values.some((value) => value.includes(query));
      const matchesStage = !filters.stage || entry.stage === filters.stage;
      const matchesBrand = !filters.brand || entry.item?.brand?.name === filters.brand;
      const matchesCategory = !filters.category || entry.item?.category?.name === filters.category;
      return matchesSearch && matchesStage && matchesBrand && matchesCategory;
    });
  }, [balances, filters]);

  // Same matrix layout as Finished Stock, but split per stage so the heading
  // can show the stage along with brand / category. Group first (summing
  // every balance row for an item/quality), then keep only the items whose
  // grouped total actually went negative — an item can hold several rows
  // (e.g. per machine) that individually look negative but net out to zero.
  const groupedShortages = useMemo(() => {
    return groupBalances(filteredBalances, { byStage: true })
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => item.total < 0)
      }))
      .filter((group) => group.items.length);
  }, [filteredBalances]);

  const exportToExcel = () => {
    exportBalanceMatrix({
      title: "Stock Missmatch (pending) — Stage / Brand / Category",
      groups: groupedShortages,
      qualityColumns,
      sheetName: "Stock missmatch",
      fileName: "stock-shortage.xlsx",
      includeLastUpdated: true
    });
  };

  const resetFilters = () => {
    setFilters({ search: "", stage: "", brand: "", category: "" });
  };

  if (!canView) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-[color:var(--danger)]/15 text-[color:var(--danger)]">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                Stock Missmatch
              </p>
              <h2 className="mt-2 text-3xl font-semibold text-[color:var(--text-strong)]">
                Negative balances by stage
              </h2>
              <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">
                Item and quality combinations whose balance has gone below zero, grouped by stage, brand, and
                category.
              </p>
            </div>
          </div>

          <button type="button" onClick={exportToExcel} className="app-button-primary gap-2">
            <Download className="h-4 w-4" />
            Export Excel
          </button>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-12">
          <div className="xl:col-span-5">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Search
            </label>
            <div className="app-input flex items-center gap-3">
              <Search className="h-5 w-5 text-[color:var(--text-soft)]" />
              <input
                type="text"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
                placeholder="Search by item, quality, stage..."
                className="h-11 w-full bg-transparent text-[color:var(--text-strong)] placeholder:text-[color:var(--text-soft)] focus:outline-none"
              />
            </div>
          </div>

          <div className="xl:col-span-2">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Stage
            </label>
            <select
              className="app-input"
              value={filters.stage}
              onChange={(event) => setFilters((current) => ({ ...current, stage: event.target.value }))}
            >
              <option value="">All Stages</option>
              {stageOptions.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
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

          <div className="xl:col-span-2">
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

          <div className="xl:col-span-1 flex items-end">
            <button
              type="button"
              onClick={resetFilters}
              className="w-full rounded-[22px] border border-white/10 bg-white/[0.04] px-3 py-3 text-sm font-semibold text-[color:var(--text-soft)] transition hover:bg-white/10"
            >
              Clear
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-4 shadow-lg sm:p-6">
        {balancesQuery.isLoading ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            <span className="inline-flex items-center gap-3"><span className="spinner" />Loading stock shortages...</span>
          </div>
        ) : null}

        {!balancesQuery.isLoading && !groupedShortages.length ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            No stock shortages found for the selected filters.
          </div>
        ) : null}

        {!balancesQuery.isLoading &&
          groupedShortages.map((group) => (
            <div
              key={`${group.stage}-${group.brand}-${group.category}`}
              className="mb-6 overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.02] last:mb-0"
            >
              <div className="flex flex-col gap-2 border-b border-white/10 bg-white/[0.04] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                    Stage / Brand / Category
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-[color:var(--text-strong)]">
                    {groupHeading(group)}
                  </h3>
                </div>
                <span className="rounded-full border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--danger)]">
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
                        {qualityColumns.map((quality) => {
                          const value = item.quantities[quality] || 0;
                          return (
                            <td
                              key={quality}
                              className={`px-4 py-3 ${value < 0 ? "font-semibold text-[color:var(--danger)]" : "text-[color:var(--text-soft)]"}`}
                            >
                              {value}
                            </td>
                          );
                        })}
                        <td className="px-4 py-3 font-semibold text-[color:var(--danger)]">{item.total}</td>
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

export default StockShortagePage;
