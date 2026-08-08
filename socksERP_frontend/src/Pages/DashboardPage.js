import React, { useContext, useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  AlertTriangle,
  Boxes,
  Layers3,
  PackageCheck,
  TrendingUp,
  Warehouse
} from "lucide-react";
import { useQuery } from "react-query";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";

const SERIES = ["#0f766e", "#34d399", "#f59e0b", "#ef4444", "#8b5cf6", "#0ea5e9", "#ec4899"];

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function getFirstName(user) {
  return user?.firstName || user?.fullName?.split(" ")[0] || user?.email?.split("@")[0] || "there";
}

function StatCard({ icon: Icon, label, value, hint, tone = "accent" }) {
  const toneClasses = {
    accent: "bg-[color:var(--accent)]/15 text-[color:var(--accent)]",
    warning: "bg-amber-500/15 text-amber-400",
    danger: "bg-[color:var(--danger)]/15 text-[color:var(--danger)]",
    info: "bg-sky-500/15 text-sky-400"
  };

  return (
    <article className="rounded-[28px] border border-white/10 bg-[color:var(--panel)] p-5 shadow-lg transition hover:-translate-y-0.5 hover:border-[color:var(--accent)]/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">{label}</p>
          <p className="mt-3 text-3xl font-semibold text-[color:var(--text-strong)]">{value}</p>
          {hint ? <p className="mt-2 text-xs text-[color:var(--text-soft)]">{hint}</p> : null}
        </div>
        <span className={`inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl ${toneClasses[tone]}`}>
          <Icon className="h-6 w-6" />
        </span>
      </div>
    </article>
  );
}

function ChartCard({ title, subtitle, children, className = "" }) {
  return (
    <section className={`rounded-[28px] border border-white/10 bg-[color:var(--panel)] p-5 shadow-lg sm:p-6 ${className}`}>
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-[color:var(--text-strong)]">{title}</h3>
        {subtitle ? <p className="mt-1 text-sm text-[color:var(--text-soft)]">{subtitle}</p> : null}
      </div>
      {children}
    </section>
  );
}

export default function DashboardPage() {
  const axiosInstance = useAxiosInstance();
  const { user: rawUser, themes } = useContext(AppContext);
  const user = getCurrentUser(rawUser);
  const role = user?.role;

  const canViewBalances = ["Admin", "Manager"].includes(role);
  const canViewOrders = ["Admin", "Manager", "Sales", "DispatchStaff"].includes(role);

  const chart = useMemo(
    () =>
      themes === "darkMode"
        ? { axis: "#8ea1a7", grid: "rgba(255,255,255,0.08)", tooltipBg: "#111f27", tooltipText: "#f6f8f8" }
        : { axis: "#74685c", grid: "rgba(0,0,0,0.08)", tooltipBg: "#fffaf2", tooltipText: "#1e1914" },
    [themes]
  );
  const tooltipStyle = {
    backgroundColor: chart.tooltipBg,
    color: chart.tooltipText,
    borderRadius: "12px",
    border: "none",
    boxShadow: "0 12px 28px -12px rgba(0,0,0,0.5)"
  };

  const itemsQuery = useQuery(["dashboard-items"], () => axiosInstance.get("/api/items"), {
    refetchOnWindowFocus: false
  });
  const flowQuery = useQuery(["dashboard-flow"], () => axiosInstance.get("/api/process-flow"), {
    refetchOnWindowFocus: false
  });
  const balancesQuery = useQuery(["dashboard-balances"], () => axiosInstance.get("/api/inventory/balances"), {
    enabled: canViewBalances,
    refetchOnWindowFocus: false
  });
  const ordersQuery = useQuery(["dashboard-orders"], () => axiosInstance.get("/api/inventory/orders"), {
    enabled: canViewOrders,
    refetchOnWindowFocus: false
  });

  const items = itemsQuery.data?.data?.data || [];
  const flowStages = useMemo(() => flowQuery.data?.data?.data?.stages || [], [flowQuery.data]);
  const balances = useMemo(() => balancesQuery.data?.data?.data || [], [balancesQuery.data]);
  const orders = useMemo(() => ordersQuery.data?.data?.data || [], [ordersQuery.data]);

  const totals = useMemo(() => {
    const onHand = balances.reduce((sum, entry) => sum + Math.max(0, Number(entry.quantity || 0)), 0);
    const shortages = balances.filter((entry) => Number(entry.quantity) < 0).length;
    const openOrders = orders.filter((order) => order.status === "Booked").length;
    const dispatched = orders.filter((order) => order.status === "Dispatched").length;
    return { onHand, shortages, openOrders, dispatched };
  }, [balances, orders]);

  const inventoryByStage = useMemo(() => {
    const map = new Map();
    balances.forEach((entry) => {
      map.set(entry.stage, (map.get(entry.stage) || 0) + Number(entry.quantity || 0));
    });
    const orderedStages = flowStages.length ? flowStages : Array.from(map.keys());
    return orderedStages
      .filter((stage) => map.has(stage))
      .map((stage) => ({ stage, quantity: map.get(stage) || 0 }));
  }, [balances, flowStages]);

  const inventoryByQuality = useMemo(() => {
    const map = new Map();
    balances.forEach((entry) => {
      const name = entry.quality?.name || "--";
      map.set(name, (map.get(name) || 0) + Math.max(0, Number(entry.quantity || 0)));
    });
    return Array.from(map.entries())
      .map(([quality, quantity]) => ({ quality, quantity }))
      .filter((row) => row.quantity > 0)
      .sort((a, b) => b.quantity - a.quantity);
  }, [balances]);

  const topItems = useMemo(() => {
    const map = new Map();
    balances.forEach((entry) => {
      const name = entry.item?.name || "--";
      map.set(name, (map.get(name) || 0) + Math.max(0, Number(entry.quantity || 0)));
    });
    return Array.from(map.entries())
      .map(([item, quantity]) => ({ item, quantity }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 6);
  }, [balances]);

  const recentOrders = useMemo(() => orders.slice(0, 6), [orders]);

  return (
    <div className="space-y-6 pb-6">
      {/* Header */}
      <section className="overflow-hidden rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Dashboard
            </p>
            <h2 className="mt-2 text-3xl font-semibold text-[color:var(--text-strong)]">
              Welcome back, {getFirstName(user)}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[color:var(--text-soft)]">
              A live snapshot of production inventory, qualities, and orders across the manufacturing flow.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 self-start rounded-full border border-white/10 bg-white/[0.05] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
            <span className="h-2 w-2 rounded-full bg-[color:var(--accent)]" />
            {String(role || "User").replace(/_/g, " ")}
          </span>
        </div>
      </section>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Boxes}
          label="Items Tracked"
          value={items.length.toLocaleString()}
          hint="Distinct items in catalogue"
          tone="info"
        />
        {canViewBalances ? (
          <StatCard
            icon={Warehouse}
            label="On-hand Units"
            value={totals.onHand.toLocaleString()}
            hint="Across all stages"
            tone="accent"
          />
        ) : null}
        {canViewOrders ? (
          <StatCard
            icon={PackageCheck}
            label="Open Orders"
            value={totals.openOrders.toLocaleString()}
            hint={`${totals.dispatched.toLocaleString()} dispatched`}
            tone="warning"
          />
        ) : null}
        {canViewBalances ? (
          <StatCard
            icon={AlertTriangle}
            label="Stock Missmatch"
            value={totals.shortages.toLocaleString()}
            hint="Item/quality below zero"
            tone="danger"
          />
        ) : (
          <StatCard
            icon={Layers3}
            label="Process Stages"
            value={(flowStages.length || 0).toLocaleString()}
            hint="Active production stages"
            tone="accent"
          />
        )}
      </div>

      {canViewBalances ? (
        <>
          {/* Charts row */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <ChartCard title="Inventory by Stage" subtitle="Net quantity held at each stage" className="xl:col-span-2">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={inventoryByStage} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                  <XAxis dataKey="stage" angle={-25} textAnchor="end" height={80} tick={{ fontSize: 12, fill: chart.axis }} stroke={chart.grid} />
                  <YAxis tick={{ fontSize: 12, fill: chart.axis }} stroke={chart.grid} />
                  <Tooltip cursor={{ fill: chart.grid }} contentStyle={tooltipStyle} />
                  <Bar dataKey="quantity" name="Quantity" fill="#0f766e" radius={[8, 8, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Inventory by Color & Size" subtitle="Share of on-hand units">
              {inventoryByQuality.length ? (
                <ResponsiveContainer width="100%" height={320}>
                  <PieChart>
                    <Pie
                      data={inventoryByQuality}
                      dataKey="quantity"
                      nameKey="quality"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={104}
                      paddingAngle={3}
                    >
                      {inventoryByQuality.map((entry, index) => (
                        <Cell key={entry.quality} fill={SERIES[index % SERIES.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 12, color: chart.axis }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-[320px] items-center justify-center text-sm text-[color:var(--text-soft)]">
                  No inventory recorded yet.
                </div>
              )}
            </ChartCard>
          </div>

          {/* Top items */}
          <ChartCard title="Top Items by On-hand Quantity" subtitle="Highest stock across all stages">
            {topItems.length ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={topItems} layout="vertical" margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12, fill: chart.axis }} stroke={chart.grid} />
                  <YAxis type="category" dataKey="item" width={140} tick={{ fontSize: 12, fill: chart.axis }} stroke={chart.grid} />
                  <Tooltip cursor={{ fill: chart.grid }} contentStyle={tooltipStyle} />
                  <Bar dataKey="quantity" name="On-hand" fill="#34d399" radius={[0, 8, 8, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[200px] items-center justify-center text-sm text-[color:var(--text-soft)]">
                No inventory recorded yet.
              </div>
            )}
          </ChartCard>
        </>
      ) : (
        <section className="rounded-[28px] border border-white/10 bg-[color:var(--panel)] p-8 text-center shadow-lg">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[color:var(--accent)]/15 text-[color:var(--accent)]">
            <TrendingUp className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-xl font-semibold text-[color:var(--text-strong)]">You're all set</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-[color:var(--text-soft)]">
            Head to the Items List to record stock movement for your stage. Detailed balance reports are available
            to Admin and Manager users.
          </p>
        </section>
      )}

      {/* Recent orders */}
      {canViewOrders ? (
        <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[color:var(--panel)] shadow-lg">
          <div className="flex items-center justify-between gap-4 px-6 py-5">
            <h3 className="text-lg font-semibold text-[color:var(--text-strong)]">Recent Orders</h3>
            <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold text-[color:var(--text-soft)]">
              {orders.length} total
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-white/10 text-sm">
              <thead className="bg-white/5 text-left text-[color:var(--text-soft)]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Order No.</th>
                  <th className="px-6 py-3 font-semibold">Item</th>
                  <th className="px-6 py-3 font-semibold">Qty</th>
                  <th className="px-6 py-3 font-semibold">Distributor</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {recentOrders.map((order) => (
                  <tr key={order._id} className="bg-white/[0.02]">
                    <td className="px-6 py-3 font-medium text-[color:var(--text-strong)]">{order.orderNumber}</td>
                    <td className="px-6 py-3 text-[color:var(--text-soft)]">{order.item?.name || "--"}</td>
                    <td className="px-6 py-3 text-[color:var(--text-soft)]">{order.quantity}</td>
                    <td className="px-6 py-3 text-[color:var(--text-soft)]">{order.distributorName || "--"}</td>
                    <td className="px-6 py-3">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] ${
                          order.status === "Dispatched"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-amber-500/15 text-amber-400"
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {!recentOrders.length ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-[color:var(--text-soft)]">
                      No orders recorded yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
