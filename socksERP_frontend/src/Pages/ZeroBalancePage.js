import React, { useContext, useMemo, useState } from "react";
import { Ban, Download, Search } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useQuery } from "react-query";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";
import { exportZeroBalanceList } from "../utils/balanceHelpers";

const ASS_QUALITY_NAME = "ASS";
// Zero balance only considers the Unfinished/Loose and Finished Stock stages.
const ZERO_BALANCE_STAGES = ["Unfinished / Loose", "Finished Stock"];

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function ZeroBalancePage() {
  const axiosInstance = useAxiosInstance();
  const { user: rawUser } = useContext(AppContext);
  const user = getCurrentUser(rawUser);
  const canView = ["Admin", "Manager"].includes(user?.role);

  const [filters, setFilters] = useState({ search: "", brand: "", category: "" });

  const itemsQuery = useQuery(["zero-balance-items"], () => axiosInstance.get("/api/items"), {
    enabled: canView,
    refetchOnWindowFocus: false
  });
  const balancesQuery = useQuery(["zero-balance-data"], () => axiosInstance.get("/api/inventory/balances"), {
    enabled: canView,
    refetchOnWindowFocus: false
  });

  const items = useMemo(() => itemsQuery.data?.data?.data || [], [itemsQuery.data]);
  const balances = useMemo(() => balancesQuery.data?.data?.data || [], [balancesQuery.data]);

  // Items that carry the ASS quality but hold no positive stock at any stage.
  const zeroBalanceItems = useMemo(() => {
    return items
      .filter((item) =>
        (item.category?.qualities || []).some(
          (quality) => String(quality.name).toUpperCase() === ASS_QUALITY_NAME
        )
      )
      .filter((item) => {
        // Present if it holds positive ASS stock in the unfinished OR finished stage.
        const presentInStages = balances.some(
          (balance) =>
            String(balance.item?._id) === String(item._id) &&
            String(balance.quality?.name).toUpperCase() === ASS_QUALITY_NAME &&
            ZERO_BALANCE_STAGES.includes(balance.stage) &&
            Number(balance.quantity) > 0
        );
        return !presentInStages;
      })
      .map((item) => ({
        id: item._id,
        itemName: item.name,
        brandName: item.brand?.name || "--",
        categoryName: item.category?.name || "--"
      }));
  }, [items, balances]);

  const brandOptions = useMemo(
    () => Array.from(new Set(zeroBalanceItems.map((row) => row.brandName).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [zeroBalanceItems]
  );
  const categoryOptions = useMemo(
    () =>
      Array.from(
        new Set(
          zeroBalanceItems
            .filter((row) => !filters.brand || row.brandName === filters.brand)
            .map((row) => row.categoryName)
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b)),
    [zeroBalanceItems, filters.brand]
  );

  const filteredItems = useMemo(() => {
    return zeroBalanceItems.filter((row) => {
      const query = filters.search.trim().toLowerCase();
      const matchesSearch =
        !query ||
        [row.itemName, row.brandName, row.categoryName].some((value) => value.toLowerCase().includes(query));
      const matchesBrand = !filters.brand || row.brandName === filters.brand;
      const matchesCategory = !filters.category || row.categoryName === filters.category;
      return matchesSearch && matchesBrand && matchesCategory;
    });
  }, [zeroBalanceItems, filters]);

  const groupedItems = useMemo(() => {
    const groups = new Map();
    filteredItems.forEach((row) => {
      const groupKey = `${row.brandName}__${row.categoryName}`;
      if (!groups.has(groupKey)) {
        groups.set(groupKey, { brand: row.brandName, category: row.categoryName, rows: [] });
      }
      groups.get(groupKey).rows.push(row);
    });
    return Array.from(groups.values())
      .map((group) => ({ ...group, rows: group.rows.sort((a, b) => a.itemName.localeCompare(b.itemName)) }))
      .sort((a, b) => `${a.brand} ${a.category}`.localeCompare(`${b.brand} ${b.category}`));
  }, [filteredItems]);

  const exportToExcel = () => {
    exportZeroBalanceList({
      title: "Zero Value — Unfinished & Finished (all category list)",
      groups: groupedItems,
      sheetName: "Zero Balance",
      fileName: "zero-balance-orders.xlsx"
    });
  };

  const resetFilters = () => {
    setFilters({ search: "", brand: "", category: "" });
  };

  const isLoading = itemsQuery.isLoading || balancesQuery.isLoading;

  if (!canView) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
              <Ban className="h-7 w-7" />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                0 Balance Order
              </p>
              <h2 className="mt-2 text-3xl font-semibold text-[color:var(--text-strong)]">
                ASS items missing from Unfinished &amp; Finished
              </h2>
              <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">
                Items that carry the <span className="font-semibold text-[color:var(--text-strong)]">ASS</span>{" "}
                quality but hold no stock in the Unfinished / Loose or Finished Stock stages, so they need to be
                produced.
              </p>
            </div>
          </div>

          <button type="button" onClick={exportToExcel} className="app-button-primary gap-2">
            <Download className="h-4 w-4" />
            Export Excel
          </button>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-12">
          <div className="xl:col-span-6">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Search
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
        {isLoading ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            Loading 0 balance items...
          </div>
        ) : null}

        {!isLoading && !groupedItems.length ? (
          <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] px-6 py-16 text-center text-[color:var(--text-soft)]">
            No 0 balance ASS items found for the selected filters.
          </div>
        ) : null}

        {!isLoading &&
          groupedItems.map((group) => (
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
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
                  {group.rows.length} item{group.rows.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-white/10 text-sm">
                  <thead className="bg-white/5 text-left text-[color:var(--text-soft)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Item</th>
                      <th className="px-4 py-3 font-semibold">Color & Size</th>
                      <th className="px-4 py-3 font-semibold">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {group.rows.map((row) => (
                      <tr key={row.id} className="bg-white/[0.02]">
                        <td className="px-4 py-3 font-medium text-[color:var(--text-strong)]">{row.itemName}</td>
                        <td className="px-4 py-3 text-[color:var(--text-soft)]">{ASS_QUALITY_NAME}</td>
                        <td className="px-4 py-3 font-semibold text-amber-400">0</td>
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

export default ZeroBalancePage;
