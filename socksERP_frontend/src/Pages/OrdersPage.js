import React, { useContext, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useQuery } from "react-query";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function formatDate(value) {
  if (!value) return "--";
  return new Date(value).toLocaleDateString("en-IN");
}

function formatDateTime(value) {
  if (!value) return "--";
  return new Date(value).toLocaleString("en-IN");
}

function getDueLabel(dispatchDate, status) {
  if (!dispatchDate) return "--";
  if (status === "Dispatched") return "Completed";

  const today = new Date();
  const dueDate = new Date(dispatchDate);
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dueStart = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
  const differenceInDays = Math.round((dueStart - todayStart) / (1000 * 60 * 60 * 24));

  if (differenceInDays < 0) return `${Math.abs(differenceInDays)} day(s) overdue`;
  if (differenceInDays === 0) return "Due today";
  return `${differenceInDays} day(s) left`;
}

function OrdersPage() {
  const axiosInstance = useAxiosInstance();
  const { user: rawUser } = useContext(AppContext);
  const user = getCurrentUser(rawUser);
  const canView = ["Admin", "Manager", "Sales", "DispatchStaff"].includes(user?.role);

  const [filters, setFilters] = useState({
    search: "",
    status: "",
    brand: "",
    category: "",
    startDate: "",
    endDate: ""
  });

  const ordersQuery = useQuery(["orders-module"], () => axiosInstance.get("/api/inventory/orders"), {
    enabled: canView,
    refetchOnWindowFocus: false
  });

  const orders = useMemo(() => ordersQuery.data?.data?.data || [], [ordersQuery.data]);

  const brands = useMemo(() => {
    return Array.from(new Set(orders.map((order) => order.brand?.name).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [orders]);

  const categories = useMemo(() => {
    return Array.from(
      new Set(
        orders
          .filter((order) => !filters.brand || order.brand?.name === filters.brand)
          .map((order) => order.category?.name)
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [orders, filters.brand]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const query = filters.search.trim().toLowerCase();
      const values = [
        order.orderNumber,
        order.bookedByName,
        order.distributorName,
        order.retailerName,
        order.brand?.name,
        order.category?.name,
        order.item?.name,
        order.quality?.name,
        order.status
      ]
        .filter(Boolean)
        .map((value) => value.toLowerCase());
      const matchesSearch = !query || values.some((value) => value.includes(query));
      const matchesStatus = !filters.status || order.status === filters.status;
      const matchesBrand = !filters.brand || order.brand?.name === filters.brand;
      const matchesCategory = !filters.category || order.category?.name === filters.category;
      const dispatchDate = order.dispatchDate ? new Date(order.dispatchDate) : null;
      const matchesStart = !filters.startDate || (dispatchDate && dispatchDate >= new Date(filters.startDate));
      const matchesEnd =
        !filters.endDate || (dispatchDate && dispatchDate <= new Date(`${filters.endDate}T23:59:59.999`));

      return matchesSearch && matchesStatus && matchesBrand && matchesCategory && matchesStart && matchesEnd;
    });
  }, [filters, orders]);

  const resetFilters = () => {
    setFilters({
      search: "",
      status: "",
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
          Orders
        </p>
        <h2 className="mt-2 text-3xl font-semibold text-[color:var(--text-strong)]">
          Pending and completed orders
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-[color:var(--text-soft)]">
          Sales users see only their own orders, while Dispatch, Admin, and Manager can monitor what
          still needs to be completed and what has already been dispatched.
        </p>

        <div className="mt-6 grid gap-4 xl:grid-cols-12">
          <div className="xl:col-span-5 flex items-center gap-3 rounded-[22px] border border-white/10 bg-white/[0.04] px-4">
            <Search className="h-5 w-5 text-[color:var(--text-soft)]" />
            <input
              type="text"
              value={filters.search}
              onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
              placeholder="Search orders"
              className="h-14 w-full bg-transparent text-[color:var(--text-strong)] placeholder:text-[color:var(--text-soft)] focus:outline-none"
            />
          </div>

          <div className="xl:col-span-2">
            <select
              className="app-input"
              value={filters.status}
              onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
            >
              <option value="">All Status</option>
              <option value="Booked">Booked</option>
              <option value="Partially Dispatched">Partially Dispatched</option>
              <option value="Dispatched">Dispatched</option>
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

          <div className="xl:col-span-3">
            <button
              type="button"
              onClick={resetFilters}
              className="w-full rounded-[22px] border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-[color:var(--text-soft)] transition hover:bg-white/10"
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
                <th className="px-4 py-3 font-semibold">Order No.</th>
                <th className="px-4 py-3 font-semibold">Booked By</th>
                <th className="px-4 py-3 font-semibold">Distributor</th>
                <th className="px-4 py-3 font-semibold">Retailer</th>
                {/* <th className="px-4 py-3 font-semibold">Brand</th> */}
                {/* <th className="px-4 py-3 font-semibold">Category</th> */}
                <th className="px-4 py-3 font-semibold">Item</th>
                <th className="px-4 py-3 font-semibold">Color & Size</th>
                <th className="px-4 py-3 font-semibold">Qty (Boxes)</th>
                <th className="px-4 py-3 font-semibold">Dispatched (Boxes)</th>
                <th className="px-4 py-3 font-semibold">Remaining (Boxes)</th>
                <th className="px-4 py-3 font-semibold">Order Time</th>
                <th className="px-4 py-3 font-semibold">Dispatch Date</th>
                <th className="px-4 py-3 font-semibold">Due</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredOrders.map((order) => (
                <tr key={order._id} className="bg-white/[0.02]">
                  <td className="px-4 py-3 font-medium text-[color:var(--text-strong)]">{order.orderNumber}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{order.bookedByName}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{order.distributorName || "--"}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{order.retailerName || "--"}</td>
                  {/* <td className="px-4 py-3 text-[color:var(--text-soft)]">{order.brand?.name || "--"}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{order.category?.name || "--"}</td> */}
                  <td className="px-4 py-3 text-[color:var(--text-strong)]">{order.item?.name || "--"}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{order.quality?.name || "--"}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{order.quantity}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{order.dispatchedQuantity || 0}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">
                    {Number(order.quantity) - Number(order.dispatchedQuantity || 0)}
                  </td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{formatDateTime(order.orderPunchTime)}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">{formatDate(order.dispatchDate)}</td>
                  <td className="px-4 py-3 text-[color:var(--text-soft)]">
                    {getDueLabel(order.dispatchDate, order.status)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] ${
                        order.status === "Dispatched"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : order.status === "Partially Dispatched"
                          ? "bg-sky-500/15 text-sky-300"
                          : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                </tr>
              ))}
              {!filteredOrders.length ? (
                <tr>
                  <td colSpan="13" className="px-4 py-10 text-center text-[color:var(--text-soft)]">
                    No orders found for the selected filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default OrdersPage;
