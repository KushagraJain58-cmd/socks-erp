import React, { useContext, useMemo, useState } from "react";
import ConfirmModal from "../Components/ConfirmModal";
import {
  createBrowserRouter,
  Navigate,
  NavLink,
  Outlet,
  RouterProvider,
  useLocation,
  useNavigate
} from "react-router-dom";
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  Box,
  ClipboardList,
  Cog,
  LayoutDashboard,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  Menu,
  Moon,
  PackageCheck,
  PackageSearch,
  Table2,
  Warehouse,
  Sun,
  X
} from "lucide-react";
import { AppContext } from "../context/AppContextProvider";
import LoginPage from "../Pages/LoginPage";
import DashboardPage from "../Pages/DashboardPage";
import AssetsPage from "../Pages/AssetsPage";
import ItemsListPage from "../Pages/ItemsListPage";
import CurrentBalancesPage from "../Pages/CurrentBalancesPage";
import FinishedStockPage from "../Pages/FinishedStockPage";
import StockShortagePage from "../Pages/StockShortagePage";
import ZeroBalancePage from "../Pages/ZeroBalancePage";
import SavedRecordsPage from "../Pages/SavedRecordsPage";
import OrdersPage from "../Pages/OrdersPage";
import MachineBalancesPage from "../Pages/MachineBalancesPage";

function getNavigationItems(user) {
  const role = getCurrentUser(user)?.role;
  const items = [
    {
      label: "Dashboard",
      path: "/dashboard",
      icon: LayoutDashboard,
      group: "Overview"
    },
    {
      label: "Items List",
      path: "/items-list",
      icon: PackageSearch,
      group: "Operations"
    }
  ];

  if (["Admin", "Manager"].includes(role)) {
    items.push({
      label: "Assets",
      path: "/assets",
      icon: Box,
      group: "Operations"
    });
  }

  if (["Admin", "Manager", "Sales", "DispatchStaff"].includes(role)) {
    items.push({
      label: "Orders",
      path: "/orders",
      icon: PackageCheck,
      group: "Operations"
    });
  }

  if (["Admin", "Manager"].includes(role)) {
    items.push(
      {
        label: "Current Balances",
        path: "/current-balances",
        icon: Table2,
        group: "Reports"
      },
      {
        label: "Machine",
        path: "/machine-balances",
        icon: Cog,
        group: "Reports"
      },
      {
        label: "Finished Stock",
        path: "/finished-stock",
        icon: Warehouse,
        group: "Reports"
      },
      {
        label: "Stock Missmatch",
        path: "/stock-shortage",
        icon: AlertTriangle,
        group: "Reports"
      },
      {
        label: "0 Balance Order",
        path: "/zero-balance",
        icon: Ban,
        group: "Reports"
      },
      {
        label: "Saved Records",
        path: "/saved-records",
        icon: ClipboardList,
        group: "Reports"
      }
    );
  }

  return items;
}

// Preserve insertion order of groups while grouping nav items.
function groupNavigationItems(items) {
  const order = [];
  const byGroup = new Map();
  items.forEach((item) => {
    const group = item.group || "Menu";
    if (!byGroup.has(group)) {
      byGroup.set(group, []);
      order.push(group);
    }
    byGroup.get(group).push(item);
  });
  return order.map((group) => ({ group, items: byGroup.get(group) }));
}

function getCurrentUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function getDisplayName(rawUser) {
  const user = getCurrentUser(rawUser);
  if (!user) return "Inventory User";

  return (
    user.fullName ||
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    user.username ||
    user.email ||
    "Inventory User"
  );
}

function getRoleLabel(rawUser) {
  const user = getCurrentUser(rawUser);
  return user?.role ? String(user.role).replace(/_/g, " ") : "Client";
}

function getInitials(rawUser) {
  return getDisplayName(rawUser)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function AppNavbar({ onOpenSidebar }) {
  const { handleLogout, themes, setThemes, user } = useContext(AppContext);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const navigationItems = useMemo(() => getNavigationItems(user), [user]);

  const pageTitle = useMemo(() => {
    const foundItem = navigationItems.find((item) =>
      location.pathname.startsWith(item.path)
    );
    return foundItem?.label || "Dashboard";
  }, [location.pathname, navigationItems]);

  const toggleTheme = () => {
    const nextTheme = themes === "darkMode" ? "lightMode" : "darkMode";
    setThemes(nextTheme);
    localStorage.setItem("themes", nextTheme);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[color:var(--panel)]/90 backdrop-blur-xl">
      <ConfirmModal
        open={confirmLogout}
        icon={LogOut}
        tone="danger"
        title="Log out?"
        message="You will need to sign in again to continue."
        confirmLabel="Log out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          handleLogout();
          navigate("/");
        }}
      />
      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-[color:var(--text-strong)] transition hover:bg-white/10 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--text-soft)]">
              Socks ERP
            </p>
            <h1 className="text-xl font-semibold text-[color:var(--text-strong)]">
              {pageTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-[color:var(--text-strong)] transition hover:-translate-y-0.5 hover:bg-white/10"
          >
            {themes === "darkMode" ? (
              <Sun className="h-5 w-5" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </button>

          <div className="hidden items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 sm:flex">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[color:var(--accent)] font-semibold text-[color:var(--accent-contrast)]">
              {getInitials(user)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[color:var(--text-strong)]">
                {getDisplayName(user)}
              </p>
              <p className="truncate text-xs uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                {getRoleLabel(user)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="inline-flex h-11 items-center gap-2 rounded-2xl border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 px-4 text-sm font-semibold text-[color:var(--danger)] transition hover:bg-[color:var(--danger)]/15"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function AppSidebar({ isOpen, onClose, collapsed, onToggleCollapse }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, handleLogout } = useContext(AppContext);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const navigationGroups = useMemo(() => groupNavigationItems(getNavigationItems(user)), [user]);
  const [tip, setTip] = useState(null);

  // Collapsed rail: show the module name next to the hovered icon. The tooltip is
  // position:fixed so the scrolling nav can't clip it.
  const tipHandlers = (label) => ({
    onMouseEnter: (event) => {
      if (!collapsed || window.innerWidth < 1024) return;
      const rect = event.currentTarget.getBoundingClientRect();
      setTip({ label, top: rect.top + rect.height / 2 });
    },
    onMouseLeave: () => setTip(null)
  });
  const hideWhenCollapsed = collapsed ? "lg:hidden" : "";

  return (
    <>
      {tip ? (
        <div
          className="pointer-events-none fixed z-[60] -translate-y-1/2 whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-white shadow-xl ring-1 ring-white/10 overlay-enter"
          style={{ left: 96, top: tip.top }}
        >
          {tip.label}
        </div>
      ) : null}
      <ConfirmModal
        open={confirmLogout}
        icon={LogOut}
        tone="danger"
        title="Log out?"
        message="You will need to sign in again to continue."
        confirmLabel="Log out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          handleLogout();
          navigate("/");
        }}
      />
      <div
        className={`fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm transition lg:hidden ${
          isOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
      />

      <aside
        className={`fixed left-0 top-0 z-40 flex h-screen w-[284px] flex-col border-r border-white/10 bg-[color:var(--shell)] shadow-2xl transition-[transform,width] duration-300 lg:translate-x-0 ${
          collapsed ? "lg:w-[84px]" : ""
        } ${isOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          {...tipHandlers("Expand sidebar")}
          className="absolute -right-3.5 top-20 z-10 hidden h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[color:var(--shell)] text-white/80 shadow-lg transition hover:bg-[color:var(--accent)] hover:text-[color:var(--accent-contrast)] lg:inline-flex"
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </button>

        {/* Brand */}
        <div className={`flex items-center justify-between gap-3 px-5 py-6 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}>
          <div className="flex items-center gap-3" {...tipHandlers("Socks ERP · Inventory Flow")}>
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-[color:var(--accent)] text-[color:var(--accent-contrast)] shadow-lg shadow-[color:var(--accent)]/30">
              <BadgeCheck className="h-6 w-6" />
            </div>
            <div className={`overflow-hidden ${hideWhenCollapsed}`}>
              <p className="text-base font-semibold leading-tight text-white">Socks ERP</p>
              <p className="text-xs font-medium uppercase tracking-[0.22em] text-white/50">
                Inventory Flow
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-white transition hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className={`flex flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 ${collapsed ? "lg:overflow-x-hidden lg:px-3" : ""}`}>
          {navigationGroups.map((section) => (
            <div key={section.group} className="flex flex-col gap-1">
              <p className={`px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-white/40 ${hideWhenCollapsed}`}>
                {section.group}
              </p>
              {collapsed ? <div className="mx-2 hidden border-t border-white/10 lg:block" /> : null}
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = location.pathname.startsWith(item.path);

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onClose}
                    {...tipHandlers(item.label)}
                    className={`group relative flex items-center gap-3 rounded-2xl py-2.5 pl-4 pr-3 text-sm font-medium transition-all duration-200 ${
                      collapsed ? "lg:justify-center lg:px-0" : ""
                    } ${
                      active
                        ? "bg-[color:var(--accent)] font-semibold text-[color:var(--accent-contrast)] shadow-lg shadow-[color:var(--accent)]/25"
                        : "text-white/70 hover:bg-white/[0.08] hover:text-white"
                    }`}
                  >
                    {active ? (
                      <span className="absolute -left-4 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-[color:var(--accent)]" />
                    ) : null}
                    <span
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition ${
                        active ? "bg-black/15" : "bg-white/[0.06] group-hover:bg-white/10"
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <span className={`truncate ${hideWhenCollapsed}`}>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* User + logout footer */}
        <div className="border-t border-white/10 px-4 py-4">
          <div className={`flex items-center gap-3 rounded-2xl bg-white/[0.05] p-3 ${collapsed ? "lg:flex-col lg:px-1" : ""}`}>
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[color:var(--accent)] text-sm font-semibold text-[color:var(--accent-contrast)]">
              {getInitials(user) || "U"}
            </div>
            <div className={`min-w-0 flex-1 ${hideWhenCollapsed}`}>
              <p className="truncate text-sm font-semibold text-white">{getDisplayName(user)}</p>
              <p className="truncate text-[11px] uppercase tracking-[0.16em] text-white/50">
                {getRoleLabel(user)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              {...tipHandlers("Logout")}
              aria-label="Logout"
              className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 text-[color:var(--danger)] transition hover:bg-[color:var(--danger)]/20"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function ProtectedLayout() {
  const { isLoggedIn } = useContext(AppContext);
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("sidebar-collapsed") === "true");

  const toggleCollapsed = () =>
    setCollapsed((current) => {
      localStorage.setItem("sidebar-collapsed", String(!current));
      return !current;
    });

  if (!isLoggedIn) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-[color:var(--background)] text-[color:var(--text)]">
      <AppSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapsed}
      />
      <div className={`transition-[padding] duration-300 ${collapsed ? "lg:pl-[84px]" : "lg:pl-[280px]"}`}>
        <AppNavbar onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6">
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <LoginPage />
  },
  {
    element: <ProtectedLayout />,
    children: [
      {
        path: "/dashboard",
        element: <DashboardPage />
      },
      {
        path: "/assets",
        element: <AssetsPage />
      },
      {
        path: "/items-list",
        element: <ItemsListPage />
      },
      {
        path: "/current-balances",
        element: <CurrentBalancesPage />
      },
      {
        path: "/machine-balances",
        element: <MachineBalancesPage />
      },
      {
        path: "/finished-stock",
        element: <FinishedStockPage />
      },
      {
        path: "/stock-shortage",
        element: <StockShortagePage />
      },
      {
        path: "/zero-balance",
        element: <ZeroBalancePage />
      },
      {
        path: "/saved-records",
        element: <SavedRecordsPage />
      },
      {
        path: "/orders",
        element: <OrdersPage />
      }
    ]
  },
  {
    path: "*",
    element: <Navigate to="/" replace />
  }
]);

function RouteApp() {
  return <RouterProvider router={router} />;
}

export default RouteApp;
