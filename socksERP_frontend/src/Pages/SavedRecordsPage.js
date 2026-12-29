import React, { useContext, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useQuery } from "react-query";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";
import { getStageUnit } from "../utils/units";
import ItemFlowModal from "../Components/ItemFlowModal";
import Pagination from "../Components/Pagination";

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function formatDateTime(value) {
  if (!value) return "--";
  return new Date(value).toLocaleString("en-IN");
}

function SavedRecordsPage() {
  const axiosInstance = useAxiosInstance();
  const { user: rawUser } = useContext(AppContext);
  const user = getCurrentUser(rawUser);
  const canView = ["Admin", "Manager"].includes(user?.role);

  const [filters, setFilters] = useState({
    search: "",
    stage: "",
    user: "",
    brand: "",
    category: "",
    startDate: "",
    endDate: ""
  });

  const [flowTarget, setFlowTarget] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const recordsQuery = useQuery(["saved-records"], () => axiosInstance.get("/api/inventory/batches"), {
    enabled: canView,
    refetchOnWindowFocus: false
  });

  const flattened = useMemo(() => {
    const batches = recordsQuery.data?.data?.data || [];
    return batches.flatMap((batch) =>
      (batch.entries || []).map((entry, index) => ({
        id: `${batch._id}-${index}`,
        createdAt: batch.createdAt,
        createdByName: batch.createdByName,
        createdByRole: batch.createdByRole,
        brandName: entry.brand?.name || "--",
        categoryName: entry.category?.name || "--",
        itemId: entry.item?._id || null,
        qualityId: entry.quality?._id || "",
        itemName: entry.item?.name || "--",
        qualityName: entry.quality?.name || "--",
        quantity: entry.quantity,
        unit: entry.unit || getStageUnit(entry.toStage),
        extraPieces: entry.extraPieces || 0,
        wastagePieces: entry.wastagePieces || 0,
        shortagePieces: entry.shortagePieces || 0,
        fromStage: entry.fromStage || "--",
        toStage: entry.toStage,
        remarks: entry.remarks || "--",
        orderNumber: entry.order?.orderNumber || "--"
      }))
    );
  }, [recordsQuery.data]);

  const users = useMemo(() => {
    return Array.from(new Set(flattened.map((row) => row.createdByName).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [flattened]);

  const brands = useMemo(() => {
    return Array.from(new Set(flattened.map((row) => row.brandName).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [flattened]);

  const categories = useMemo(() => {
    return Array.from(
      new Set(
        flattened
          .filter((row) => !filters.brand || row.brandName === filters.brand)
          .map((row) => row.categoryName)
          .filter((value) => value && value !== "--")
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [flattened, filters.brand]);

  const stages = useMemo(() => {
    return Array.from(
      new Set(flattened.flatMap((row) => [row.fromStage, row.toStage]).filter((value) => value && value !== "--"))
    ).sort((a, b) => a.localeCompare(b));
  }, [flattened]);

  const filtered = useMemo(() => {
    return flattened.filter((row) => {
      const query = filters.search.trim().toLowerCase();
      const values = [
        row.createdByName,
        row.createdByRole,
        row.brandName,
        row.categoryName,
        row.itemName,
        row.qualityName,
        row.orderNumber,
        row.remarks
      ]
        .filter(Boolean)
        .map((value) => value.toLowerCase());
      const matchesSearch = !query || values.some((value) => value.includes(query));
      const matchesStage =
        !filters.stage || row.toStage === filters.stage || row.fromStage === filters.stage;
      const matchesUser = !filters.user || row.createdByName === filters.user;
      const matchesBrand = !filters.brand || row.brandName === filters.brand;
      const matchesCategory = !filters.category || row.categoryName === filters.category;
      const createdAt = row.createdAt ? new Date(row.createdAt) : null;
      const matchesStart = !filters.startDate || (createdAt && createdAt >= new Date(filters.startDate));
      const matchesEnd =
        !filters.endDate || (createdAt && createdAt <= new Date(`${filters.endDate}T23:59:59.999`));

      return (
        matchesSearch &&
        matchesStage &&
        matchesUser &&
        matchesBrand &&
        matchesCategory &&
        matchesStart &&
        matchesEnd
      );
    });
  }, [flattened, filters]);

  // Back to the first page whenever the filters or page size change.
  useEffect(() => {
    setPage(1);
  }, [filters, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize]
  );

  const resetFilters = () => {
    setFilters({
      search: "",
      stage: "",
      user: "",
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
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
          Saved Records
        </p>
        <h2 className="mt-2 text-3xl font-semibold text-[color:var(--text-strong)]">
          Activity log for saved inventory lists
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">
          Review who moved what, from which stage, to which stage, and when the list was saved.
        </p>

        <div className="mt-6 grid gap-4 xl:grid-cols-12">
          <div className="xl:col-span-4 app-input flex items-center gap-3">
            <Search className="h-5 w-5 text-[color:var(--text-soft)]" />
            <input
              type="text"
              value={filters.search}
              onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
              placeholder="Search records"
              className="h-11 w-full bg-transparent text-[color:var(--text-strong)] placeholder:text-[color:var(--text-soft)] focus:outline-none"
            />
          </div>

          <div className="xl:col-span-2">
            <select
              className="app-input"
              value={filters.stage}
              onChange={(event) => setFilters((current) => ({ ...current, stage: event.target.value }))}
            >
              <option value="">All Stages</option>
              {stages.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <select
              className="app-input"
              value={filters.user}
              onChange={(event) => setFilters((current) => ({ ...current, user: event.target.value }))}
            >
              <option value="">All Users</option>
              {users.map((recordUser) => (
                <option key={recordUser} value={recordUser}>
                  {recordUser}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <select
              className="app-input"
              value={filters.brand}
              onChange={(event) =>
                setFilters((current) => ({ ...current, brand: event.target.value, category: "" }))
              }
            >
              <option value="">All Brands</option>
              {brands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <select
              className="app-input"
              value={filters.category}
              onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <button
              type="button"
              onClick={resetFilters}
              className="filter-clear"
            >
              Clear Filters
            </button>
          </div>

          <div className="xl:col-span-3">
            <input
              type="date"
              className="app-input"
              value={filters.startDate}
              onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))}
            />
          </div>

          <div className="xl:col-span-3">
            <input
              type="date"
              className="app-input"
              value={filters.endDate}
              onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))}
            />
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-[32px] border border-white/10 bg-[color:var(--panel)] shadow-lg">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-white/5 text-left text-[color:var(--text-soft)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Recorded By</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Brand</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Item</th>
                <th className="px-4 py-3 font-semibold">Color & Size</th>
                <th className="px-4 py-3 font-semibold">From</th>
                <th className="px-4 py-3 font-semibold">To</th>
                <th className="px-4 py-3 font-semibold">Qty</th>
                <th className="px-4 py-3 font-semibold">Extra Pcs</th>
                <th className="px-4 py-3 font-semibold">Shortage Pcs</th>
                <th className="px-4 py-3 font-semibold">Wastage Pcs</th>
                <th className="px-4 py-3 font-semibold">Order No.</th>
                <th className="px-4 py-3 font-semibold">Remarks</th>
                <th className="px-4 py-3 font-semibold">Saved At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {pagedRows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => row.itemId && setFlowTarget(row)}
                  title="Click to see this item's distribution flow"
                  className="cursor-pointer bg-white/[0.02] transition hover:bg-[color:var(--accent)]/10"
                >
                  <td className="px-4 py-3 text-[color:var(--text-strong)]">{row.createdByName}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.createdByRole}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.brandName}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.categoryName}</td>
                  <td className="px-4 py-3 font-semibold text-[color:var(--accent)] underline decoration-dotted underline-offset-4">{row.itemName}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.qualityName}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.fromStage}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.toStage}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">
                    {row.quantity} {row.unit}
                  </td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.extraPieces || "--"}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.shortagePieces || "--"}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.wastagePieces || "--"}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.orderNumber}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{row.remarks}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{formatDateTime(row.createdAt)}</td>
                </tr>
              ))}
              {!filtered.length ? (
                <tr>
                  <td colSpan="14" className="px-4 py-10 text-center text-[color:var(--text-soft)]">
                    No saved records found for the selected filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {filtered.length ? (
          <Pagination
            page={currentPage}
            pageSize={pageSize}
            total={filtered.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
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

export default SavedRecordsPage;
