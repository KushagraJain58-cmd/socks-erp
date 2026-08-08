import React, { createContext, useContext, useState } from "react";

const AppContext = createContext();

const STAGES = [
  "Yarn",
  "Machine",
  "Silia",
  "Unfinished / Loose",
  "Press",
  "Finished Stock",
  "Dispatched",
];

// Mock data
const mockUsers = [
  {
    id: "1",
    name: "Admin User",
    email: "admin@socks.com",
    role: "admin",
    permissions: ["all"],
  },
  {
    id: "2",
    name: "Yarn Manager",
    email: "yarn@socks.com",
    role: "Yarn",
    permissions: ["add_inventory"],
  },
  {
    id: "3",
    name: "Machine Operator",
    email: "machine@socks.com",
    role: "Machine",
    permissions: ["add_inventory"],
  },
];

const mockBrands = [
  { id: "1", name: "ComfortFit" },
  { id: "2", name: "SportPro" },
  { id: "3", name: "Luxury Line" },
];

const mockCategories = [
  { id: "1", name: "Athletic", brandId: "2" },
  { id: "2", name: "Casual", brandId: "1" },
  { id: "3", name: "Formal", brandId: "3" },
];

const mockItems = [
  { id: "1", name: "Running Socks", brandId: "2", categoryId: "1" },
  { id: "2", name: "Ankle Socks", brandId: "1", categoryId: "2" },
  { id: "3", name: "Dress Socks", brandId: "3", categoryId: "3" },
  { id: "4", name: "Compression Socks", brandId: "2", categoryId: "1" },
];

const mockInventory = [
  {
    id: "1",
    itemId: "1",
    quality: "ASS",
    quantity: 500,
    stage: "Yarn",
    userId: "2",
    timestamp: new Date("2026-03-15"),
  },
  {
    id: "2",
    itemId: "1",
    quality: "BL",
    quantity: 300,
    stage: "Machine",
    userId: "3",
    timestamp: new Date("2026-03-16"),
  },
];

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState(mockUsers);
  const [brands, setBrands] = useState(mockBrands);
  const [categories, setCategories] = useState(mockCategories);
  const [items, setItems] = useState(mockItems);
  const [inventory, setInventory] = useState(mockInventory);
  const [activeStages, setActiveStages] = useState(STAGES);

  const login = (email, password) => {
    const foundUser = users.find((u) => u.email === email);
    if (foundUser) {
      setUser(foundUser);
    }
  };

  const logout = () => setUser(null);

  const addUser = (newUser) => {
    const user = { ...newUser, id: Date.now().toString() };
    setUsers([...users, user]);
  };

  const updateUser = (id, updates) => {
    setUsers(users.map((u) => (u.id === id ? { ...u, ...updates } : u)));
  };

  const deleteUser = (id) => {
    setUsers(users.filter((u) => u.id !== id));
  };

  const addBrand = (name) => {
    setBrands([...brands, { id: Date.now().toString(), name }]);
  };

  const addCategory = (name, brandId) => {
    setCategories([
      ...categories,
      { id: Date.now().toString(), name, brandId },
    ]);
  };

  const addItem = (name, brandId, categoryId) => {
    setItems([
      ...items,
      { id: Date.now().toString(), name, brandId, categoryId },
    ]);
  };

  const addInventory = (entries) => {
    const newEntries = entries.map((entry) => ({
      ...entry,
      id: Date.now().toString() + Math.random(),
      timestamp: new Date(),
    }));
    setInventory([...inventory, ...newEntries]);
  };

  const updateActiveStages = (stages) => {
    setActiveStages(stages);
  };

  const getInventoryByStage = (stage) => {
    return inventory.filter((inv) => inv.stage === stage);
  };

  const getInventoryByItem = (itemId) => {
    return inventory.filter((inv) => inv.itemId === itemId);
  };

  const value = {
    user,
    users,
    brands,
    categories,
    items,
    inventory,
    activeStages,
    login,
    logout,
    addUser,
    updateUser,
    deleteUser,
    addBrand,
    addCategory,
    addItem,
    addInventory,
    updateActiveStages,
    getInventoryByStage,
    getInventoryByItem,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within AppProvider");
  }
  return context;
}