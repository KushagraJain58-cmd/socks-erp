import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  Boxes,
  ChevronDown,
  ChevronUp,
  Cog,
  Edit3,
  GitBranch,
  Layers3,
  Package,
  Plus,
  ShieldCheck,
  Trash2,
  Users
} from "lucide-react";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { Navigate } from "react-router-dom";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";

const USER_ROLES = [
  "Admin",
  "Manager",
  "YarnStaff",
  "MachineStaff",
  "SiliaStaff",
  "UnfinishedStaff",
  "PressPackagingStaff",
  "FinishedStaff",
  "Sales",
  "DispatchStaff"
];

const userFormDefaults = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  role: "Manager",
  password: "",
  machines: [],
  allMachines: false
};

const nameFormDefaults = { name: "" };
const machineFormDefaults = { code: "", name: "", dailyTarget: "" };
const categoryFormDefaults = { name: "", brand: "", qualities: [], forSchool: false };
const itemFormDefaults = {
  name: "",
  brand: "",
  category: "",
  itemPrice: "",
  size: "",
  colors: "",
  silaiPrice: "",
  cylinder: "",
  yarn: "",
  weight: "",
  weightDifference: "",
  mrp: "",
  wsp: ""
};
const defaultProcessFlowStages = [
  "Machine",
  "Silia",
  "Unfinished / Loose",
  "Press",
  "Finished Stock",
  "Orders",
  "Dispatched"
];
const allProcessFlowStages = [...defaultProcessFlowStages];

function extractUser(rawUser) {
  return rawUser?.clientUser || rawUser || null;
}

function ModalShell({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4 py-8">
      <div className="w-full max-w-3xl rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h3 className="text-2xl font-semibold text-[color:var(--text-strong)]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-[color:var(--text-soft)] transition hover:bg-white/10"
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EmptyState({ text }) {
  return (
    <div className="rounded-[24px] border border-dashed border-white/10 bg-white/[0.03] p-8 text-sm text-[color:var(--text-soft)]">
      {text}
    </div>
  );
}

function CardActions({ canManage, onEdit, onDelete }) {
  if (!canManage) return null;
  return (
    <div className="flex gap-2">
      <button type="button" onClick={onEdit} className="rounded-2xl border border-white/10 p-2 text-[color:var(--text-soft)] transition hover:-translate-y-0.5 hover:bg-white/10">
        <Edit3 className="h-4 w-4" />
      </button>
      <button type="button" onClick={onDelete} className="rounded-2xl border border-[color:var(--danger)]/30 p-2 text-[color:var(--danger)] transition hover:-translate-y-0.5 hover:bg-[color:var(--danger)]/10">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function CardAvatar({ icon: Icon, label }) {
  return (
    <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-[color:var(--accent)]/15 text-[color:var(--accent)]">
      {Icon ? <Icon className="h-6 w-6" /> : <span className="text-base font-semibold">{label}</span>}
    </div>
  );
}

function DetailField({ label, value }) {
  const display = value === 0 || value ? value : "--";
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--text-soft)]">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-[color:var(--text-strong)]">{display}</p>
    </div>
  );
}

function formatMoney(value) {
  if (value === 0 || value) return `₹${value}`;
  return "--";
}

function AssetsPage() {
  const axiosInstance = useAxiosInstance();
  const queryClient = useQueryClient();
  const { user: rawUser } = useContext(AppContext);
  const user = extractUser(rawUser);
  const canManageAssets = ["Admin", "Manager"].includes(user?.role);

  const [activeTab, setActiveTab] = useState("users");
  const [pageError, setPageError] = useState("");

  const [userModal, setUserModal] = useState({ open: false, mode: "create", record: null });
  const [brandModal, setBrandModal] = useState({ open: false, mode: "create", record: null });
  const [qualityModal, setQualityModal] = useState({ open: false, mode: "create", record: null });
  const [categoryModal, setCategoryModal] = useState({ open: false, mode: "create", record: null });
  const [itemModal, setItemModal] = useState({ open: false, mode: "create", record: null });
  const [machineModal, setMachineModal] = useState({ open: false, mode: "create", record: null });

  const [userForm, setUserForm] = useState(userFormDefaults);
  const [brandForm, setBrandForm] = useState(nameFormDefaults);
  const [qualityForm, setQualityForm] = useState(nameFormDefaults);
  const [categoryForm, setCategoryForm] = useState(categoryFormDefaults);
  const [itemForm, setItemForm] = useState(itemFormDefaults);
  const [machineForm, setMachineForm] = useState(machineFormDefaults);
  const [processFlowStages, setProcessFlowStages] = useState(defaultProcessFlowStages);
  const [itemFilters, setItemFilters] = useState({ brand: "", category: "" });

  const usersQuery = useQuery(["asset-users"], () => axiosInstance.get("/api/users"), {
    refetchOnWindowFocus: false
  });
  const brandsQuery = useQuery(["asset-brands"], () => axiosInstance.get("/api/brands"), {
    refetchOnWindowFocus: false
  });
  const qualitiesQuery = useQuery(["asset-qualities"], () => axiosInstance.get("/api/qualities"), {
    refetchOnWindowFocus: false
  });
  const categoriesQuery = useQuery(["asset-categories"], () => axiosInstance.get("/api/categories"), {
    refetchOnWindowFocus: false
  });
  const itemCategoriesQuery = useQuery(
    ["asset-categories-by-brand", itemForm.brand],
    () => axiosInstance.get(`/api/categories?brandId=${itemForm.brand}`),
    { enabled: Boolean(itemForm.brand), refetchOnWindowFocus: false }
  );
  const itemsQuery = useQuery(["asset-items"], () => axiosInstance.get("/api/items"), {
    refetchOnWindowFocus: false
  });
  const processFlowQuery = useQuery(["asset-process-flow"], () => axiosInstance.get("/api/process-flow"), {
    refetchOnWindowFocus: false
  });
  const machinesQuery = useQuery(["asset-machines"], () => axiosInstance.get("/api/machines"), {
    refetchOnWindowFocus: false
  });

  const users = usersQuery.data?.data?.data || [];
  const brands = brandsQuery.data?.data?.data || [];
  const qualities = qualitiesQuery.data?.data?.data || [];
  const machines = machinesQuery.data?.data?.data || [];
  const categories = useMemo(() => categoriesQuery.data?.data?.data || [], [categoriesQuery.data]);
  const filteredCategories = itemCategoriesQuery.data?.data?.data || [];
  const items = useMemo(() => itemsQuery.data?.data?.data || [], [itemsQuery.data]);
  const processFlow = processFlowQuery.data?.data?.data;

  const itemFilterCategories = useMemo(
    () =>
      itemFilters.brand
        ? categories.filter((category) => (category.brand?._id || category.brand) === itemFilters.brand)
        : categories,
    [categories, itemFilters.brand]
  );

  const displayedItems = useMemo(
    () =>
      items.filter((entry) => {
        const brandId = entry.brand?._id || entry.brand;
        const categoryId = entry.category?._id || entry.category;
        if (itemFilters.brand && brandId !== itemFilters.brand) return false;
        if (itemFilters.category && categoryId !== itemFilters.category) return false;
        return true;
      }),
    [items, itemFilters]
  );

  useEffect(() => {
    if (processFlow?.stages?.length) {
      setProcessFlowStages(processFlow.stages);
    }
  }, [processFlow]);

  const tabs = useMemo(
    () => [
      { id: "users", label: "Users", icon: Users },
      { id: "brands", label: "Brands", icon: Package },
      { id: "qualities", label: "Color & Size", icon: ShieldCheck },
      { id: "categories", label: "Categories", icon: Layers3 },
      { id: "items", label: "Items", icon: Boxes },
      { id: "machines", label: "Machine", icon: Cog },
      { id: "process-flow", label: "Process Flow", icon: GitBranch }
    ],
    []
  );

  const invalidateAssetQueries = () => {
    queryClient.invalidateQueries("asset-users");
    queryClient.invalidateQueries("asset-brands");
    queryClient.invalidateQueries("asset-qualities");
    queryClient.invalidateQueries("asset-categories");
    queryClient.invalidateQueries("asset-categories-by-brand");
    queryClient.invalidateQueries("asset-items");
    queryClient.invalidateQueries("asset-process-flow");
    queryClient.invalidateQueries("asset-machines");
  };

  const createUserMutation = useMutation((payload) => axiosInstance.post("/api/users", payload), {
    onSuccess: () => {
      invalidateAssetQueries();
      setUserModal({ open: false, mode: "create", record: null });
      setUserForm(userFormDefaults);
      setPageError("");
    },
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to create user")
  });
  const updateUserMutation = useMutation(
    ({ id, payload }) => axiosInstance.put(`/api/users/${id}`, payload),
    {
      onSuccess: () => {
        invalidateAssetQueries();
        setUserModal({ open: false, mode: "create", record: null });
        setUserForm(userFormDefaults);
        setPageError("");
      },
      onError: (error) => setPageError(error?.response?.data?.message || "Unable to update user")
    }
  );
  const deleteUserMutation = useMutation((id) => axiosInstance.delete(`/api/users/${id}`), {
    onSuccess: invalidateAssetQueries,
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to delete user")
  });

  const createBrandMutation = useMutation((payload) => axiosInstance.post("/api/brands", payload), {
    onSuccess: () => {
      invalidateAssetQueries();
      setBrandModal({ open: false, mode: "create", record: null });
      setBrandForm(nameFormDefaults);
      setPageError("");
    },
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to create brand")
  });
  const updateBrandMutation = useMutation(
    ({ id, payload }) => axiosInstance.put(`/api/brands/${id}`, payload),
    {
      onSuccess: () => {
        invalidateAssetQueries();
        setBrandModal({ open: false, mode: "create", record: null });
        setBrandForm(nameFormDefaults);
        setPageError("");
      },
      onError: (error) => setPageError(error?.response?.data?.message || "Unable to update brand")
    }
  );
  const deleteBrandMutation = useMutation((id) => axiosInstance.delete(`/api/brands/${id}`), {
    onSuccess: invalidateAssetQueries,
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to delete brand")
  });

  const createQualityMutation = useMutation((payload) => axiosInstance.post("/api/qualities", payload), {
    onSuccess: () => {
      invalidateAssetQueries();
      setQualityModal({ open: false, mode: "create", record: null });
      setQualityForm(nameFormDefaults);
      setPageError("");
    },
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to create quality")
  });
  const updateQualityMutation = useMutation(
    ({ id, payload }) => axiosInstance.put(`/api/qualities/${id}`, payload),
    {
      onSuccess: () => {
        invalidateAssetQueries();
        setQualityModal({ open: false, mode: "create", record: null });
        setQualityForm(nameFormDefaults);
        setPageError("");
      },
      onError: (error) => setPageError(error?.response?.data?.message || "Unable to update quality")
    }
  );
  const deleteQualityMutation = useMutation((id) => axiosInstance.delete(`/api/qualities/${id}`), {
    onSuccess: invalidateAssetQueries,
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to delete quality")
  });

  const createCategoryMutation = useMutation((payload) => axiosInstance.post("/api/categories", payload), {
    onSuccess: () => {
      invalidateAssetQueries();
      setCategoryModal({ open: false, mode: "create", record: null });
      setCategoryForm(categoryFormDefaults);
      setPageError("");
    },
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to create category")
  });
  const updateCategoryMutation = useMutation(
    ({ id, payload }) => axiosInstance.put(`/api/categories/${id}`, payload),
    {
      onSuccess: () => {
        invalidateAssetQueries();
        setCategoryModal({ open: false, mode: "create", record: null });
        setCategoryForm(categoryFormDefaults);
        setPageError("");
      },
      onError: (error) => setPageError(error?.response?.data?.message || "Unable to update category")
    }
  );
  const deleteCategoryMutation = useMutation((id) => axiosInstance.delete(`/api/categories/${id}`), {
    onSuccess: invalidateAssetQueries,
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to delete category")
  });

  const createItemMutation = useMutation((payload) => axiosInstance.post("/api/items", payload), {
    onSuccess: () => {
      invalidateAssetQueries();
      setItemModal({ open: false, mode: "create", record: null });
      setItemForm(itemFormDefaults);
      setPageError("");
    },
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to create item")
  });
  const updateItemMutation = useMutation(
    ({ id, payload }) => axiosInstance.put(`/api/items/${id}`, payload),
    {
      onSuccess: () => {
        invalidateAssetQueries();
        setItemModal({ open: false, mode: "create", record: null });
        setItemForm(itemFormDefaults);
        setPageError("");
      },
      onError: (error) => setPageError(error?.response?.data?.message || "Unable to update item")
    }
  );
  const deleteItemMutation = useMutation((id) => axiosInstance.delete(`/api/items/${id}`), {
    onSuccess: invalidateAssetQueries,
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to delete item")
  });
  const createMachineMutation = useMutation((payload) => axiosInstance.post("/api/machines", payload), {
    onSuccess: () => {
      invalidateAssetQueries();
      setMachineModal({ open: false, mode: "create", record: null });
      setMachineForm(machineFormDefaults);
      setPageError("");
    },
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to create machine")
  });
  const updateMachineMutation = useMutation(
    ({ id, payload }) => axiosInstance.put(`/api/machines/${id}`, payload),
    {
      onSuccess: () => {
        invalidateAssetQueries();
        setMachineModal({ open: false, mode: "create", record: null });
        setMachineForm(machineFormDefaults);
        setPageError("");
      },
      onError: (error) => setPageError(error?.response?.data?.message || "Unable to update machine")
    }
  );
  const deleteMachineMutation = useMutation((id) => axiosInstance.delete(`/api/machines/${id}`), {
    onSuccess: invalidateAssetQueries,
    onError: (error) => setPageError(error?.response?.data?.message || "Unable to delete machine")
  });

  const saveProcessFlowMutation = useMutation(
    (payload) => axiosInstance.put("/api/process-flow", { stages: payload }),
    {
      onSuccess: () => {
        invalidateAssetQueries();
        setPageError("");
      },
      onError: (error) => setPageError(error?.response?.data?.message || "Unable to save process flow")
    }
  );

  const openUserModal = (record = null) => {
    setPageError("");
    if (record) {
      setUserForm({
        firstName: record.firstName || "",
        lastName: record.lastName || "",
        email: record.email || "",
        phone: record.phone || "",
        role: record.role || "Manager",
        password: "",
        machines: (record.machines || []).map((machine) => machine._id || machine),
        allMachines: Boolean(record.allMachines)
      });
      setUserModal({ open: true, mode: "edit", record });
      return;
    }

    setUserForm(userFormDefaults);
    setUserModal({ open: true, mode: "create", record: null });
  };

  const openNameModal = (setter, formSetter, record) => {
    setPageError("");
    formSetter({ name: record?.name || "" });
    setter({ open: true, mode: record ? "edit" : "create", record: record || null });
  };

  const openMachineModal = (record = null) => {
    setPageError("");
    setMachineForm({
      code: record?.code || "",
      name: record?.name || "",
      dailyTarget: record?.dailyTarget ?? ""
    });
    setMachineModal({ open: true, mode: record ? "edit" : "create", record: record || null });
  };

  const openCategoryModal = (record = null) => {
    setPageError("");
    if (record) {
      setCategoryForm({
        name: record.name || "",
        brand: record.brand?._id || record.brand || "",
        qualities: (record.qualities || []).map((quality) => quality._id || quality),
        forSchool: Boolean(record.forSchool)
      });
      setCategoryModal({ open: true, mode: "edit", record });
      return;
    }

    setCategoryForm(categoryFormDefaults);
    setCategoryModal({ open: true, mode: "create", record: null });
  };

  const openItemModal = (record = null) => {
    setPageError("");
    if (record) {
      setItemForm({
        name: record.name || "",
        brand: record.brand?._id || record.brand || "",
        category: record.category?._id || record.category || "",
        itemPrice: record.itemPrice ?? "",
        size: record.size || "",
        colors: record.colors || "",
        silaiPrice: record.silaiPrice ?? "",
        cylinder: record.cylinder || "",
        yarn: record.yarn || "",
        weight: record.weight || "",
        weightDifference: record.weightDifference ?? "",
        mrp: record.mrp ?? "",
        wsp: record.wsp ?? ""
      });
      setItemModal({ open: true, mode: "edit", record });
      return;
    }

    setItemForm(itemFormDefaults);
    setItemModal({ open: true, mode: "create", record: null });
  };

  const moveProcessStage = (index, direction) => {
    setProcessFlowStages((current) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= current.length) {
        return current;
      }

      const next = [...current];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  };

  const removeProcessStage = (stageToRemove) => {
    setProcessFlowStages((current) => current.filter((stage) => stage !== stageToRemove));
  };

  const addProcessStage = (stageToAdd) => {
    setProcessFlowStages((current) => {
      if (current.includes(stageToAdd)) {
        return current;
      }

      const next = [...current, stageToAdd];
      next.sort(
        (left, right) =>
          allProcessFlowStages.indexOf(left) - allProcessFlowStages.indexOf(right)
      );
      return next;
    });
  };

  const availableProcessStages = allProcessFlowStages.filter(
    (stage) => !processFlowStages.includes(stage)
  );

  const pressSourceStages = ["Machine", "Silia", "Unfinished / Loose"].filter((stage) =>
    processFlowStages.includes(stage)
  );
  const pressStageIncluded = processFlowStages.includes("Press");

  if (!canManageAssets) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-lg sm:p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
              Assets Management
            </p>
            <h2 className="mt-2 text-3xl font-semibold text-[color:var(--text-strong)]">
              Manage users, brands, quality, categories, and items
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-[color:var(--text-soft)]">
              Brands can be managed by Admin and Manager users. Categories now carry
              multiple qualities and a school flag, and items are linked through
              brand-to-category dependency.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-4 shadow-lg sm:p-6">
        <div className="flex flex-wrap gap-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-[20px] px-4 py-3 text-sm font-semibold transition ${
                  active
                    ? "bg-[color:var(--accent)] text-[color:var(--accent-contrast)]"
                    : "border border-white/10 bg-white/5 text-[color:var(--text-soft)] hover:bg-white/10"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {pageError ? (
          <div className="mt-4 rounded-[20px] border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 px-4 py-3 text-sm text-[color:var(--danger)]">
            {pageError}
          </div>
        ) : null}

        {activeTab === "users" ? (
          <div className="mt-6 space-y-4">
            {canManageAssets ? (
              <div className="flex justify-end">
                <button type="button" onClick={() => openUserModal()} className="app-button-primary gap-2">
                  <Plus className="h-4 w-4" />
                  Add User
                </button>
              </div>
            ) : null}
            {users.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {users.map((entry) => (
                  <article key={entry._id} className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5 transition hover:border-[color:var(--accent)]/40 hover:bg-white/[0.05]">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <CardAvatar label={`${entry.firstName?.[0] || ""}${entry.lastName?.[0] || ""}`.toUpperCase() || "U"} />
                        <div className="min-w-0">
                          <h3 className="truncate text-lg font-semibold text-[color:var(--text-strong)]">
                            {entry.firstName} {entry.lastName}
                          </h3>
                          <p className="mt-1 truncate text-sm text-[color:var(--text-soft)]">{entry.email}</p>
                          <p className="mt-1 text-sm text-[color:var(--text-soft)]">{entry.phone || "--"}</p>
                          <span className="mt-3 inline-flex rounded-full bg-[color:var(--accent)]/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                            {entry.role}
                          </span>
                        </div>
                      </div>
                      <CardActions canManage={canManageAssets} onEdit={() => openUserModal(entry)} onDelete={() => deleteUserMutation.mutate(entry._id)} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState text="No users found." />
            )}
          </div>
        ) : null}

        {activeTab === "brands" ? (
          <div className="mt-6 space-y-4">
            {canManageAssets ? (
              <div className="flex justify-end">
                <button type="button" onClick={() => openNameModal(setBrandModal, setBrandForm)} className="app-button-primary gap-2">
                  <Plus className="h-4 w-4" />
                  Add Brand
                </button>
              </div>
            ) : null}
            {brands.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {brands.map((entry) => (
                  <article key={entry._id} className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5 transition hover:border-[color:var(--accent)]/40 hover:bg-white/[0.05]">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <CardAvatar icon={Package} />
                        <h3 className="truncate text-lg font-semibold text-[color:var(--text-strong)]">{entry.name}</h3>
                      </div>
                      <CardActions canManage={canManageAssets} onEdit={() => openNameModal(setBrandModal, setBrandForm, entry)} onDelete={() => deleteBrandMutation.mutate(entry._id)} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState text="No brands found." />
            )}
          </div>
        ) : null}

        {activeTab === "qualities" ? (
          <div className="mt-6 space-y-4">
            {canManageAssets ? (
              <div className="flex justify-end">
                <button type="button" onClick={() => openNameModal(setQualityModal, setQualityForm)} className="app-button-primary gap-2">
                  <Plus className="h-4 w-4" />
                  Add Color & Size
                </button>
              </div>
            ) : null}
            {qualities.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {qualities.map((entry) => (
                  <article key={entry._id} className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5 transition hover:border-[color:var(--accent)]/40 hover:bg-white/[0.05]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <CardAvatar icon={ShieldCheck} />
                        <h3 className="truncate text-lg font-semibold text-[color:var(--text-strong)]">{entry.name}</h3>
                      </div>
                      <CardActions canManage={canManageAssets} onEdit={() => openNameModal(setQualityModal, setQualityForm, entry)} onDelete={() => deleteQualityMutation.mutate(entry._id)} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState text="No qualities found." />
            )}
          </div>
        ) : null}

        {activeTab === "categories" ? (
          <div className="mt-6 space-y-4">
            {canManageAssets ? (
              <div className="flex justify-end">
                <button type="button" onClick={() => openCategoryModal()} className="app-button-primary gap-2">
                  <Plus className="h-4 w-4" />
                  Add Category
                </button>
              </div>
            ) : null}
            {categories.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {categories.map((entry) => (
                  <article key={entry._id} className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5 transition hover:border-[color:var(--accent)]/40 hover:bg-white/[0.05]">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <CardAvatar icon={Layers3} />
                        <div className="min-w-0">
                          <h3 className="truncate text-lg font-semibold text-[color:var(--text-strong)]">{entry.name}</h3>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold text-[color:var(--text-soft)]">
                              <Package className="h-3 w-3" />
                              {entry.brand?.name || "--"}
                            </span>
                            {entry.forSchool ? (
                              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400">
                                School
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {(entry.qualities || []).map((quality) => (
                              <span key={quality._id} className="rounded-full bg-[color:var(--accent)]/15 px-3 py-1 text-xs font-semibold text-[color:var(--accent)]">
                                {quality.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <CardActions canManage={canManageAssets} onEdit={() => openCategoryModal(entry)} onDelete={() => deleteCategoryMutation.mutate(entry._id)} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState text="No categories found." />
            )}
          </div>
        ) : null}

        {activeTab === "items" ? (
          <div className="mt-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="grid w-full gap-3 sm:max-w-xl sm:grid-cols-2">
                <select
                  className="app-input"
                  value={itemFilters.brand}
                  onChange={(event) => setItemFilters({ brand: event.target.value, category: "" })}
                >
                  <option value="">All Brands</option>
                  {brands.map((brand) => (
                    <option key={brand._id} value={brand._id}>{brand.name}</option>
                  ))}
                </select>
                <select
                  className="app-input"
                  value={itemFilters.category}
                  onChange={(event) => setItemFilters((current) => ({ ...current, category: event.target.value }))}
                >
                  <option value="">All Categories</option>
                  {itemFilterCategories.map((category) => (
                    <option key={category._id} value={category._id}>{category.name}</option>
                  ))}
                </select>
              </div>
              {canManageAssets ? (
                <button type="button" onClick={() => openItemModal()} className="app-button-primary gap-2">
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              ) : null}
            </div>
            {displayedItems.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {displayedItems.map((entry) => (
                  <article key={entry._id} className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5 transition hover:border-[color:var(--accent)]/40 hover:bg-white/[0.05]">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <CardAvatar icon={Boxes} />
                        <div className="min-w-0">
                          <h3 className="truncate text-lg font-semibold text-[color:var(--text-strong)]">{entry.name}</h3>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold text-[color:var(--text-soft)]">
                              <Package className="h-3 w-3" />
                              {entry.brand?.name || "--"}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold text-[color:var(--text-soft)]">
                              <Layers3 className="h-3 w-3" />
                              {entry.category?.name || "--"}
                            </span>
                          </div>
                        </div>
                      </div>
                      <CardActions canManage={canManageAssets} onEdit={() => openItemModal(entry)} onDelete={() => deleteItemMutation.mutate(entry._id)} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      <DetailField label="Item Price" value={formatMoney(entry.itemPrice)} />
                      <DetailField label="Silai Price" value={formatMoney(entry.silaiPrice)} />
                      <DetailField label="Size" value={entry.size} />
                      <DetailField label="Colors" value={entry.colors} />
                      <DetailField label="Cylinder" value={entry.cylinder} />
                      <DetailField label="Yarn" value={entry.yarn} />
                      <DetailField label="Weight (per dozen)" value={entry.weight} />
                      <DetailField label="Weight Difference" value={entry.weightDifference != null ? `± ${entry.weightDifference} kg` : null} />
                      <DetailField label="MRP" value={formatMoney(entry.mrp)} />
                      <DetailField label="WSP" value={formatMoney(entry.wsp)} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState text="No items found." />
            )}
          </div>
        ) : null}

        {activeTab === "machines" ? (
          <div className="mt-6 space-y-4">
            {canManageAssets ? (
              <div className="flex justify-end">
                <button type="button" onClick={() => openMachineModal()} className="app-button-primary gap-2">
                  <Plus className="h-4 w-4" />
                  Add Machine
                </button>
              </div>
            ) : null}
            {machines.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {machines.map((entry) => (
                  <article key={entry._id} className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5 transition hover:border-[color:var(--accent)]/40 hover:bg-white/[0.05]">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <CardAvatar icon={Cog} />
                        <div className="min-w-0">
                          <h3 className="truncate text-lg font-semibold text-[color:var(--text-strong)]">{entry.code}</h3>
                          <p className="mt-1 truncate text-sm text-[color:var(--text-soft)]">{entry.name || "--"}</p>
                          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                            Target: {entry.dailyTarget || 0}/day
                          </p>
                        </div>
                      </div>
                      <CardActions canManage={canManageAssets} onEdit={() => openMachineModal(entry)} onDelete={() => deleteMachineMutation.mutate(entry._id)} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState text="No machines found." />
            )}
          </div>
        ) : null}

        {activeTab === "process-flow" ? (
          <div className="mt-6 space-y-6">
            <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
              <article className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-[color:var(--text-strong)]">
                      Process Stages
                    </h3>
                    <p className="mt-2 text-sm text-[color:var(--text-soft)]">
                      Reorder the stages and save to upsert the current process flow.
                    </p>
                  </div>
                  {canManageAssets ? (
                    <button
                      type="button"
                      onClick={() => saveProcessFlowMutation.mutate(processFlowStages)}
                      disabled={saveProcessFlowMutation.isLoading}
                      className="app-button-primary"
                    >
                      {saveProcessFlowMutation.isLoading ? "Saving..." : "Save Flow"}
                    </button>
                  ) : null}
                </div>

                <div className="mt-5 space-y-3">
                  {processFlowStages.map((stage, index) => (
                    <motion.div
                      key={stage}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex items-center justify-between gap-3 rounded-[20px] border border-white/10 bg-white/[0.04] px-4 py-4"
                    >
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[color:var(--accent)]/15 text-sm font-semibold text-[color:var(--accent)]">
                          {index + 1}
                        </span>
                        <span className="font-semibold text-[color:var(--text-strong)]">{stage}</span>
                      </div>
                      {canManageAssets ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => moveProcessStage(index, -1)}
                            disabled={index === 0}
                            className="rounded-2xl border border-white/10 p-2 text-[color:var(--text-soft)] transition hover:-translate-y-0.5 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={`Move ${stage} up`}
                          >
                            <ChevronUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveProcessStage(index, 1)}
                            disabled={index === processFlowStages.length - 1}
                            className="rounded-2xl border border-white/10 p-2 text-[color:var(--text-soft)] transition hover:translate-y-0.5 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={`Move ${stage} down`}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeProcessStage(stage)}
                            className="rounded-2xl border border-[color:var(--danger)]/30 p-2 text-[color:var(--danger)] transition hover:bg-[color:var(--danger)]/10"
                            aria-label={`Remove ${stage}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ) : null}
                    </motion.div>
                  ))}
                </div>

                {canManageAssets && availableProcessStages.length ? (
                  <div className="mt-6">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                      Add Removed Stages Back
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {availableProcessStages.map((stage) => (
                        <button
                          key={stage}
                          type="button"
                          onClick={() => addProcessStage(stage)}
                          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-[color:var(--text-strong)] transition hover:bg-white/10"
                        >
                          <Plus className="h-4 w-4 text-[color:var(--accent)]" />
                          {stage}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </article>

              <article className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5">
                <h3 className="text-lg font-semibold text-[color:var(--text-strong)]">
                  Flow Preview
                </h3>
                <p className="mt-2 text-sm text-[color:var(--text-soft)]">
                  Press can receive input from Machine, Silia, or Unfinished / Loose.
                </p>

                <div className="mt-6 flex flex-col items-center gap-4">
                  {pressStageIncluded ? (
                    <>
                      <div className="grid w-full gap-3 md:grid-cols-3">
                        {pressSourceStages.map((stage, index) => (
                          <motion.div
                            key={stage}
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.22, delay: index * 0.04 }}
                            className="rounded-[20px] border border-white/10 bg-white/[0.05] px-4 py-4 text-center text-sm font-semibold text-[color:var(--text-strong)]"
                          >
                            {stage}
                          </motion.div>
                        ))}
                      </div>
                      <div className="grid w-full gap-2 md:grid-cols-3">
                        {pressSourceStages.map((stage, index) => (
                          <motion.div
                            key={`${stage}-arrow`}
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.2, delay: 0.08 + index * 0.05 }}
                            className="flex items-center justify-center text-[color:var(--accent)]"
                          >
                            <ArrowDown className="h-5 w-5" />
                          </motion.div>
                        ))}
                      </div>
                      <motion.div
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.24, delay: 0.16 }}
                        className="rounded-[22px] bg-[color:var(--accent)] px-6 py-4 text-center text-sm font-semibold text-[color:var(--accent-contrast)] shadow-lg shadow-[color:var(--accent)]/20"
                      >
                        Press
                      </motion.div>
                    </>
                  ) : null}

                  <div className="mt-2 flex w-full flex-col items-center gap-3">
                    {processFlowStages.map((stage, index) => {
                      if (pressSourceStages.includes(stage) || stage === "Press") {
                        return null;
                      }

                      return (
                        <motion.div
                          key={stage}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2 }}
                          className="flex w-full flex-col items-center gap-3"
                        >
                          {index > 0 ? (
                            <div className="flex items-center justify-center text-[color:var(--accent)]">
                              <ArrowDown className="h-5 w-5" />
                            </div>
                          ) : null}
                          <div className="w-full rounded-[20px] border border-white/10 bg-white/[0.05] px-4 py-4 text-center text-sm font-semibold text-[color:var(--text-strong)]">
                            {stage}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              </article>
            </div>
          </div>
        ) : null}
      </section>

      {userModal.open ? (
        <ModalShell title={userModal.mode === "edit" ? "Edit User" : "Add User"} onClose={() => setUserModal({ open: false, mode: "create", record: null })}>
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              const payload = { ...userForm };
              if (!payload.password) {
                delete payload.password;
              }
              if (userModal.mode === "edit") {
                updateUserMutation.mutate({ id: userModal.record._id, payload });
              } else {
                createUserMutation.mutate(payload);
              }
            }}
          >
            <input className="app-input" placeholder="First name" value={userForm.firstName} onChange={(event) => setUserForm((current) => ({ ...current, firstName: event.target.value }))} required />
            <input className="app-input" placeholder="Last name" value={userForm.lastName} onChange={(event) => setUserForm((current) => ({ ...current, lastName: event.target.value }))} required />
            <input type="email" className="app-input" placeholder="Email" value={userForm.email} onChange={(event) => setUserForm((current) => ({ ...current, email: event.target.value }))} required />
            <input className="app-input" placeholder="Phone" value={userForm.phone} onChange={(event) => setUserForm((current) => ({ ...current, phone: event.target.value }))} />
            <select className="app-input" value={userForm.role} onChange={(event) => setUserForm((current) => ({ ...current, role: event.target.value }))}>
              {USER_ROLES.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
            <input type="password" className="app-input" placeholder={userModal.mode === "edit" ? "Leave blank to keep password" : "Password"} value={userForm.password} onChange={(event) => setUserForm((current) => ({ ...current, password: event.target.value }))} required={userModal.mode !== "edit"} />
            {userForm.role === "MachineStaff" ? (
              <div className="sm:col-span-2 space-y-3 rounded-[22px] border border-white/10 bg-white/5 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                  Machine Access
                </p>
                <label className="flex items-center gap-3 text-sm font-semibold text-[color:var(--text-strong)]">
                  <input
                    type="checkbox"
                    checked={userForm.allMachines}
                    onChange={(event) =>
                      setUserForm((current) => ({ ...current, allMachines: event.target.checked, machines: [] }))
                    }
                  />
                  All Machines
                </label>
                {!userForm.allMachines ? (
                  <select
                    multiple
                    className="app-input min-h-[140px] py-4"
                    value={userForm.machines}
                    onChange={(event) =>
                      setUserForm((current) => ({
                        ...current,
                        machines: Array.from(event.target.selectedOptions, (option) => option.value)
                      }))
                    }
                  >
                    {machines.map((machine) => (
                      <option key={machine._id} value={machine._id}>
                        {machine.code}{machine.name ? ` — ${machine.name}` : ""}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <button type="submit" className="app-button-primary">
                {userModal.mode === "edit" ? "Save User" : "Create User"}
              </button>
            </div>
          </form>
        </ModalShell>
      ) : null}

      {machineModal.open ? (
        <ModalShell title={machineModal.mode === "edit" ? "Edit Machine" : "Add Machine"} onClose={() => setMachineModal({ open: false, mode: "create", record: null })}>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (machineModal.mode === "edit") {
                updateMachineMutation.mutate({ id: machineModal.record._id, payload: machineForm });
              } else {
                createMachineMutation.mutate(machineForm);
              }
            }}
          >
            <input className="app-input" placeholder="Machine number" value={machineForm.code} onChange={(event) => setMachineForm((current) => ({ ...current, code: event.target.value }))} required />
            <input className="app-input" placeholder="Machine name (optional)" value={machineForm.name} onChange={(event) => setMachineForm((current) => ({ ...current, name: event.target.value }))} />
            <input
              type="number"
              min="0"
              className="app-input"
              placeholder="Daily production target"
              value={machineForm.dailyTarget}
              onChange={(event) => setMachineForm((current) => ({ ...current, dailyTarget: event.target.value }))}
            />
            <button type="submit" className="app-button-primary">{machineModal.mode === "edit" ? "Save Machine" : "Create Machine"}</button>
          </form>
        </ModalShell>
      ) : null}

      {brandModal.open ? (
        <ModalShell title={brandModal.mode === "edit" ? "Edit Brand" : "Add Brand"} onClose={() => setBrandModal({ open: false, mode: "create", record: null })}>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (brandModal.mode === "edit") {
                updateBrandMutation.mutate({ id: brandModal.record._id, payload: brandForm });
              } else {
                createBrandMutation.mutate(brandForm);
              }
            }}
          >
            <input className="app-input" placeholder="Brand name" value={brandForm.name} onChange={(event) => setBrandForm({ name: event.target.value })} required />
            <button type="submit" className="app-button-primary">{brandModal.mode === "edit" ? "Save Brand" : "Create Brand"}</button>
          </form>
        </ModalShell>
      ) : null}

      {qualityModal.open ? (
        <ModalShell title={qualityModal.mode === "edit" ? "Edit Color & Size" : "Add Color & Size"} onClose={() => setQualityModal({ open: false, mode: "create", record: null })}>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (qualityModal.mode === "edit") {
                updateQualityMutation.mutate({ id: qualityModal.record._id, payload: qualityForm });
              } else {
                createQualityMutation.mutate(qualityForm);
              }
            }}
          >
            <input className="app-input" placeholder="Color & Size name" value={qualityForm.name} onChange={(event) => setQualityForm({ name: event.target.value })} required />
            <button type="submit" className="app-button-primary">{qualityModal.mode === "edit" ? "Save Color & Size" : "Create Color & Size"}</button>
          </form>
        </ModalShell>
      ) : null}

      {categoryModal.open ? (
        <ModalShell title={categoryModal.mode === "edit" ? "Edit Category" : "Add Category"} onClose={() => setCategoryModal({ open: false, mode: "create", record: null })}>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (categoryModal.mode === "edit") {
                updateCategoryMutation.mutate({ id: categoryModal.record._id, payload: categoryForm });
              } else {
                createCategoryMutation.mutate(categoryForm);
              }
            }}
          >
            <select className="app-input" value={categoryForm.brand} onChange={(event) => setCategoryForm((current) => ({ ...current, brand: event.target.value }))} required>
              <option value="">Select brand</option>
              {brands.map((brand) => (
                <option key={brand._id} value={brand._id}>{brand.name}</option>
              ))}
            </select>
            <select
              multiple
              className="app-input min-h-[180px] py-4"
              value={categoryForm.qualities}
              onChange={(event) =>
                setCategoryForm((current) => ({
                  ...current,
                  qualities: Array.from(event.target.selectedOptions, (option) => option.value)
                }))
              }
            >
              {qualities.map((quality) => (
                <option key={quality._id} value={quality._id}>{quality.name}</option>
              ))}
            </select>
            <label className="flex items-center gap-3 rounded-[22px] border border-white/10 bg-white/5 px-4 py-4 text-sm font-semibold text-[color:var(--text-strong)]">
              <input type="checkbox" checked={categoryForm.forSchool} onChange={(event) => setCategoryForm((current) => ({ ...current, forSchool: event.target.checked }))} />
              For School
            </label>
            <input className="app-input" placeholder="Category name" value={categoryForm.name} onChange={(event) => setCategoryForm((current) => ({ ...current, name: event.target.value }))} required />
            <button type="submit" className="app-button-primary">{categoryModal.mode === "edit" ? "Save Category" : "Create Category"}</button>
          </form>
        </ModalShell>
      ) : null}

      {itemModal.open ? (
        <ModalShell title={itemModal.mode === "edit" ? "Edit Item" : "Add Item"} onClose={() => setItemModal({ open: false, mode: "create", record: null })}>
          <form
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (itemModal.mode === "edit") {
                updateItemMutation.mutate({ id: itemModal.record._id, payload: itemForm });
              } else {
                createItemMutation.mutate(itemForm);
              }
            }}
          >
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                Item Details
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <select
                  className="app-input"
                  value={itemForm.brand}
                  onChange={(event) =>
                    setItemForm((current) => ({ ...current, brand: event.target.value, category: "" }))
                  }
                  required
                >
                  <option value="">Select brand</option>
                  {brands.map((brand) => (
                    <option key={brand._id} value={brand._id}>{brand.name}</option>
                  ))}
                </select>
                <select className="app-input" value={itemForm.category} onChange={(event) => setItemForm((current) => ({ ...current, category: event.target.value }))} required>
                  <option value="">Select category</option>
                  {filteredCategories.map((category) => (
                    <option key={category._id} value={category._id}>{category.name}</option>
                  ))}
                </select>
                <input className="app-input sm:col-span-2" placeholder="Item name" value={itemForm.name} onChange={(event) => setItemForm((current) => ({ ...current, name: event.target.value }))} required />
                <input type="number" step="0.01" min="0" className="app-input" placeholder="Item price" value={itemForm.itemPrice} onChange={(event) => setItemForm((current) => ({ ...current, itemPrice: event.target.value }))} />
                <input type="number" step="0.01" min="0" className="app-input" placeholder="Silai price" value={itemForm.silaiPrice} onChange={(event) => setItemForm((current) => ({ ...current, silaiPrice: event.target.value }))} />
                <input className="app-input" placeholder="Size" value={itemForm.size} onChange={(event) => setItemForm((current) => ({ ...current, size: event.target.value }))} />
                <input className="app-input" placeholder="Colors" value={itemForm.colors} onChange={(event) => setItemForm((current) => ({ ...current, colors: event.target.value }))} />
                <input className="app-input" placeholder="Cylinder" value={itemForm.cylinder} onChange={(event) => setItemForm((current) => ({ ...current, cylinder: event.target.value }))} />
                <input className="app-input" placeholder="Yarn" value={itemForm.yarn} onChange={(event) => setItemForm((current) => ({ ...current, yarn: event.target.value }))} />
                <input className="app-input" placeholder="Weight of 1 dozen (kg, e.g. 0.5)" value={itemForm.weight} onChange={(event) => setItemForm((current) => ({ ...current, weight: event.target.value }))} />
                <input type="number" min="0" step="any" className="app-input" placeholder="Weight difference allowed (kg, e.g. 0.1)" value={itemForm.weightDifference} onChange={(event) => setItemForm((current) => ({ ...current, weightDifference: event.target.value }))} />
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                Sales Related Details
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <input type="number" step="0.01" min="0" className="app-input" placeholder="MRP" value={itemForm.mrp} onChange={(event) => setItemForm((current) => ({ ...current, mrp: event.target.value }))} />
                <input type="number" step="0.01" min="0" className="app-input" placeholder="WSP" value={itemForm.wsp} onChange={(event) => setItemForm((current) => ({ ...current, wsp: event.target.value }))} />
              </div>
            </div>

            <button type="submit" className="app-button-primary">{itemModal.mode === "edit" ? "Save Item" : "Create Item"}</button>
          </form>
        </ModalShell>
      ) : null}
    </div>
  );
}

export default AssetsPage;
