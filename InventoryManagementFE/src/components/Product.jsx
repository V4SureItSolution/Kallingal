// ItemsPage.jsx
import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  Plus,
  Download,
  Upload,
  Trash2,
  Save,
  Search,
  RefreshCw,
  X,
  CheckCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  Edit,
  Hash,
  Layers,
  BarChart3,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { API_BASE_URL } from "../utils/api";
import { formatDate } from "../utils/dateUtils";
import StockGroupModal from "./StockGroupModal";
import StockGroupSummary from "./StockGroupSummary";

const API_URL = `${API_BASE_URL}/products`;
const STOCK_GROUP_API_URL = `${API_BASE_URL}/stock-groups`;
const SUPPLIER_API_URL = API_BASE_URL;
const BILLING_API_URL = `${API_BASE_URL}/billing`;

const DEFAULT_UNITS = ["NOS", "PCS", "SET", "BOX", "KG"];

const formatINR = (val) => {
  const num = parseFloat(val) || 0;
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export default function ItemsPage() {
  const [activeTab, setActiveTab] = useState("inventory"); // "inventory" | "summary"
  const [items, setItems] = useState([]);
  const [stockGroups, setStockGroups] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedStockGroup, setSelectedStockGroup] = useState("all");
  const [sortBy, setSortBy] = useState("id");
  const [sortDir, setSortDir] = useState("desc");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [inventoryStats, setInventoryStats] = useState({
    total_products: 0,
    total_quantity: 0,
    total_stock_value: 0,
  });

  // Stock Group Management Modal
  const [showStockGroupModal, setShowStockGroupModal] = useState(false);

  // Edit / Add modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [showInlineGroupForm, setShowInlineGroupForm] = useState(false);
  const [inlineGroupName, setInlineGroupName] = useState("");
  const [creatingInlineGroup, setCreatingInlineGroup] = useState(false);
  const [customUnitMode, setCustomUnitMode] = useState(false);

  // Import modal state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importedItems, setImportedItems] = useState([]);
  const [processingImport, setProcessingImport] = useState(false);
  const [importStats, setImportStats] = useState({
    added: 0,
    updated: 0,
    skipped: 0,
  });

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Pending bills modal state
  const [showPendingBillsModal, setShowPendingBillsModal] = useState(false);
  const [pendingBills, setPendingBills] = useState([]);
  const [loadingPendingBills, setLoadingPendingBills] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);
  const [billItems, setBillItems] = useState([]);
  const [processingBill, setProcessingBill] = useState(false);

  // Track processed supply items to prevent duplicates
  const processedItemIds = useRef(new Set());
  const isProcessing = useRef(false);

  const showMessage = useCallback((type, text) => {
    setMessage({ type, text });
  }, []);

  // ================= CALCULATE AMOUNT & STOCK VALUE =================
  const calculateAmount = useCallback((item) => {
    const buy = parseFloat(item.buyPrice) || 0;
    const sell = parseFloat(item.sellPrice) || 0;
    const stockRate = parseFloat(item.stockRate) || 0;
    const qty = parseInt(item.quantity, 10) || 0;
    const amount = (sell * qty).toFixed(2);
    const stockValue = (stockRate * qty).toFixed(2);

    return {
      ...item,
      unit: (item.unit || "NOS").toUpperCase(),
      buyPrice: item.buyPrice === "" ? "" : buy,
      sellPrice: item.sellPrice === "" ? "" : sell,
      stockRate: item.stockRate === "" ? "" : stockRate,
      quantity: item.quantity === "" ? "" : qty,
      amount,
      stockValue,
    };
  }, []);

  // ================= LOAD STOCK GROUPS & STATS =================
  const loadStockGroups = useCallback(async () => {
    try {
      const res = await fetch(STOCK_GROUP_API_URL);
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();
      setStockGroups(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      console.error("Error fetching stock groups:", err);
    }
  }, []);

  const loadStatistics = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/statistics`);
      if (!res.ok) return;
      const data = await res.json();
      setInventoryStats({
        total_products: data.total_products || 0,
        total_quantity: data.total_quantity || 0,
        total_stock_value: data.total_stock_value || 0,
      });
    } catch (err) {
      console.error("Error fetching product statistics:", err);
    }
  }, []);

  // ================= LOAD PRODUCTS FROM BACKEND =================
  const loadProducts = useCallback(
    async (
      page = 1,
      searchTerm = search,
      groupFilter = selectedStockGroup,
      sortField = sortBy,
      sortDirection = sortDir
    ) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          per_page: String(itemsPerPage),
          sort_by: sortField,
          sort_dir: sortDirection,
        });
        if (searchTerm && searchTerm.trim()) {
          params.set("search", searchTerm.trim());
        }
        if (groupFilter && groupFilter !== "all") {
          params.set("stock_group_id", groupFilter);
        }

        const res = await fetch(`${API_URL}?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const data = await res.json();

        let productsArray = [];
        if (data && data.items && Array.isArray(data.items)) {
          productsArray = data.items;
          setTotalItems(data.total || 0);
          setTotalPages(Math.max(1, data.pages || 1));
          setCurrentPage(data.current_page || page);
        } else if (Array.isArray(data)) {
          productsArray = data;
          setTotalItems(productsArray.length);
          setTotalPages(Math.max(1, Math.ceil(productsArray.length / itemsPerPage)));
        } else {
          productsArray = [];
          setTotalItems(0);
          setTotalPages(1);
        }

        const processedItems = productsArray.map((item) =>
          calculateAmount({ ...item, id: item.id })
        );
        setItems(processedItems);
        loadStatistics();
      } catch (err) {
        console.error("Error fetching products:", err);
        showMessage("error", "Failed to load products");
      } finally {
        setLoading(false);
      }
    },
    [itemsPerPage, search, selectedStockGroup, sortBy, sortDir, calculateAmount, showMessage, loadStatistics]
  );

  // Initial load of stock groups
  useEffect(() => {
    loadStockGroups();
  }, [loadStockGroups]);

  // Reload products when search, group filter, or sort changes
  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts(1, search, selectedStockGroup, sortBy, sortDir);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, selectedStockGroup, sortBy, sortDir, loadProducts]);

  // Auto-hide message after 4 seconds
  useEffect(() => {
    if (message.text) {
      const timer = setTimeout(() => {
        setMessage({ type: "", text: "" });
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // ================= DUPLICATE CHECK =================
  const isSameProduct = (a, b) => {
    const aCode = (a.productCode || "").trim().toLowerCase();
    const bCode = (b.productCode || "").trim().toLowerCase();
    if (aCode && bCode) {
      return aCode === bCode;
    }

    const aBuyPrice = parseFloat(a.buyPrice || a.buy_price || 0);
    const bBuyPrice = parseFloat(b.buyPrice || b.buy_price || 0);

    return (
      a.name?.toLowerCase() === b.name?.toLowerCase() &&
      (a.model || "").toLowerCase() === (b.model || "").toLowerCase() &&
      (a.type || "").toLowerCase() === (b.type || "").toLowerCase() &&
      parseFloat(a.watts || 0) === parseFloat(b.watts || 0) &&
      aBuyPrice === bBuyPrice
    );
  };

  // ================= UPDATE SUPPLY ITEM STATUS =================
  const updateSupplyItemStatus = useCallback(async (itemId, newStatus) => {
    try {
      const response = await fetch(`${SUPPLIER_API_URL}/items/${itemId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        console.error(`Failed to update status for item ${itemId}`);
      }
    } catch (err) {
      console.error(`Error updating status for item ${itemId}:`, err);
    }
  }, []);

  // ================= AUTO-PROCESS PENDING SUPPLIES =================
  const processPendingSupplies = useCallback(
    async (pendingItems) => {
      try {
        const allProductsRes = await fetch(`${API_URL}?page=1&per_page=1000`);
        const allProductsData = await allProductsRes.json();
        let allProducts = [];

        if (allProductsData && Array.isArray(allProductsData.items)) {
          allProducts = allProductsData.items;
        }

        let addedCount = 0;
        let updatedCount = 0;
        const successfullyProcessed = [];

        for (const supplyItem of pendingItems) {
          try {
            if (processedItemIds.current.has(supplyItem.id)) {
              continue;
            }

            const existingItem = allProducts.find((item) =>
              isSameProduct(item, supplyItem)
            );

            if (existingItem) {
              const supplyQty = parseInt(supplyItem.quantity, 10) || 1;
              const currentQty = parseInt(existingItem.quantity, 10) || 0;
              const newQty = currentQty + supplyQty;

              const updateRes = await fetch(`${API_URL}/${existingItem.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  quantity: newQty,
                }),
              });

              if (updateRes.ok) {
                updatedCount++;
                successfullyProcessed.push(supplyItem.id);
              }
            } else {
              const supplyQty = parseInt(supplyItem.quantity, 10) || 1;
              const newItem = {
                name: supplyItem.name,
                model: supplyItem.model || "",
                type: supplyItem.type || "",
                watts: supplyItem.watts || "",
                unit: "NOS",
                buyPrice: parseFloat(supplyItem.buy_price || supplyItem.buyPrice || 0),
                sellPrice: parseFloat(supplyItem.sell_price || supplyItem.sellPrice || 0),
                stockRate: 0,
                quantity: supplyQty,
              };

              const createRes = await fetch(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(newItem),
              });

              if (createRes.ok) {
                addedCount++;
                successfullyProcessed.push(supplyItem.id);
              }
            }

            if (successfullyProcessed.includes(supplyItem.id)) {
              processedItemIds.current.add(supplyItem.id);
              await updateSupplyItemStatus(supplyItem.id, "In Inventory");
            }
          } catch (itemError) {
            console.error(`Error processing supply item ${supplyItem.id}:`, itemError);
          }
        }

        if (addedCount > 0 || updatedCount > 0) {
          await loadProducts(1);
          showMessage(
            "success",
            `Auto-processed ${successfullyProcessed.length} supply item(s):\n` +
              `${addedCount} new product(s) added\n` +
              `${updatedCount} existing product(s) updated`
          );
        }
      } catch (err) {
        console.error("Error processing pending supplies:", err);
      }
    },
    [loadProducts, showMessage, updateSupplyItemStatus]
  );

  const checkAndProcessPendingSupplies = useCallback(async () => {
    if (isProcessing.current) return;

    try {
      isProcessing.current = true;
      const res = await fetch(`${SUPPLIER_API_URL}/suppliers-with-items`, {
        credentials: "include",
      });
      if (!res.ok) return;

      const data = await res.json();
      if (data.success && data.suppliers) {
        const pendingItems = [];
        data.suppliers.forEach((supplier) => {
          if (supplier.items && supplier.items.length > 0) {
            supplier.items.forEach((item) => {
              if (item.status === "Pending" && !processedItemIds.current.has(item.id)) {
                pendingItems.push({
                  ...item,
                  supplierName: supplier.name,
                  supplierCompany: supplier.company,
                  supplierId: supplier.id,
                });
              }
            });
          }
        });

        if (pendingItems.length > 0) {
          await processPendingSupplies(pendingItems);
        }
      }
    } catch (err) {
      console.error("Error checking pending supplies:", err);
    } finally {
      isProcessing.current = false;
    }
  }, [processPendingSupplies]);

  useEffect(() => {
    const initialCheck = setTimeout(() => {
      checkAndProcessPendingSupplies();
    }, 1000);
    const interval = setInterval(checkAndProcessPendingSupplies, 30000);
    return () => {
      clearTimeout(initialCheck);
      clearInterval(interval);
    };
  }, [checkAndProcessPendingSupplies]);

  // ================= PENDING BILLS =================
  const loadPendingBills = async () => {
    setLoadingPendingBills(true);
    try {
      const res = await fetch(`${BILLING_API_URL}/bills/pending-items`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();
      if (data.success && data.bills) {
        setPendingBills(data.bills);
      }
    } catch (err) {
      console.error("Error loading pending bills:", err);
      showMessage("error", "Failed to load pending bills");
    } finally {
      setLoadingPendingBills(false);
    }
  };

  const loadBillItems = async (billId) => {
    try {
      const res = await fetch(`${BILLING_API_URL}/bills/${billId}/items/pending`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();
      if (data.success && data.items) {
        setBillItems(data.items);
      }
    } catch (err) {
      console.error("Error loading bill items:", err);
      showMessage("error", "Failed to load bill items");
    }
  };

  const handleSelectBill = (bill) => {
    setSelectedBill(bill);
    loadBillItems(bill.id);
  };

  const handleProcessBillItem = async (itemId, billId) => {
    try {
      const res = await fetch(
        `${BILLING_API_URL}/bills/${billId}/items/${itemId}/complete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
        }
      );
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();
      if (data.success) {
        showMessage("success", "Item completed successfully!");
        setBillItems((prevItems) =>
          prevItems.map((item) =>
            item.id === itemId ? { ...item, item_status: "completed" } : item
          )
        );
        await loadProducts(currentPage);
        const updatedItems = billItems.map((item) =>
          item.id === itemId ? { ...item, item_status: "completed" } : item
        );
        if (updatedItems.every((item) => item.item_status === "completed")) {
          await loadPendingBills();
          setSelectedBill(null);
          setBillItems([]);
        }
      }
    } catch (err) {
      showMessage("error", `Failed to process item: ${err.message}`);
    }
  };

  const handleProcessBill = async (billId) => {
    if (!window.confirm("Are you sure you want to complete all pending items in this bill?")) {
      return;
    }
    setProcessingBill(true);
    try {
      const res = await fetch(`${BILLING_API_URL}/bills/${billId}/complete-all`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();
      if (data.success) {
        showMessage("success", `Successfully completed ${data.completedCount} items!`);
        await loadProducts(currentPage);
        await loadPendingBills();
        setSelectedBill(null);
        setBillItems([]);
      }
    } catch (err) {
      showMessage("error", `Failed to process bill: ${err.message}`);
    } finally {
      setProcessingBill(false);
    }
  };

  // ================= EDIT / ADD ITEM FUNCTIONS =================
  const openModalWithItem = (item) => {
    const unitValue = (item.unit || "NOS").toUpperCase();
    setCustomUnitMode(!DEFAULT_UNITS.includes(unitValue));
    setShowInlineGroupForm(false);
    setInlineGroupName("");
    setEditingItem({ ...item });
    setShowEditModal(true);
  };

  const handleEditClick = (item) => {
    openModalWithItem({
      ...item,
      productCode: item.productCode || "",
      stockGroupId: item.stockGroupId || "",
      unit: item.unit || "NOS",
      stockRate: item.stockRate ?? 0,
      isNew: false,
    });
  };

  const handleAddNewItem = () => {
    const newItem = calculateAmount({
      id: `new-${Date.now()}`,
      productCode: "",
      name: "",
      model: "",
      type: "",
      stockGroupId: "",
      watts: "",
      unit: "NOS",
      buyPrice: "",
      sellPrice: "",
      stockRate: "",
      quantity: "",
      isNew: true,
    });
    openModalWithItem(newItem);
  };

  const handleEditChange = (field, value) => {
    setEditingItem((prev) => {
      const updated = { ...prev, [field]: value };
      return calculateAmount(updated);
    });
  };

  const handleInlineCreateGroup = async () => {
    const trimmed = inlineGroupName.trim();
    if (!trimmed) {
      showMessage("error", "Enter a stock group name");
      return;
    }
    setCreatingInlineGroup(true);
    try {
      const res = await fetch(STOCK_GROUP_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create stock group");
      }
      await loadStockGroups();
      handleEditChange("stockGroupId", data.id);
      setInlineGroupName("");
      setShowInlineGroupForm(false);
      showMessage("success", `Stock group "${data.name}" created`);
    } catch (err) {
      showMessage("error", err.message);
    } finally {
      setCreatingInlineGroup(false);
    }
  };

  const handleEditSave = async () => {
    if (!editingItem) return;

    if (!editingItem.name || editingItem.name.trim() === "") {
      showMessage("error", "Product name is required");
      return;
    }

    const numericFields = [
      { key: "buyPrice", label: "Buy Price" },
      { key: "sellPrice", label: "Sell Price" },
      { key: "stockRate", label: "Stock Rate" },
      { key: "quantity", label: "Quantity" },
    ];
    for (const f of numericFields) {
      const val = Number(editingItem[f.key] || 0);
      if (Number.isNaN(val) || val < 0) {
        showMessage("error", `${f.label} cannot be negative`);
        return;
      }
    }

    setSaving(true);
    try {
      const productData = {
        productCode: (editingItem.productCode || "").trim(),
        name: editingItem.name.trim(),
        model: editingItem.model?.trim() || "",
        type: editingItem.type?.trim() || "",
        watts: editingItem.watts?.toString() || "",
        stockGroupId: editingItem.stockGroupId
          ? parseInt(editingItem.stockGroupId, 10)
          : null,
        unit: (editingItem.unit || "NOS").trim().toUpperCase() || "NOS",
        buyPrice: parseFloat(editingItem.buyPrice) || 0,
        sellPrice: parseFloat(editingItem.sellPrice) || 0,
        stockRate: parseFloat(editingItem.stockRate) || 0,
        quantity: parseInt(editingItem.quantity, 10) || 0,
      };

      const url = editingItem.isNew ? API_URL : `${API_URL}/${editingItem.id}`;
      const method = editingItem.isNew ? "POST" : "PUT";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.errors
            ? errorData.errors.join(", ")
            : errorData.error ||
                `Failed to ${editingItem.isNew ? "create" : "update"} product`
        );
      }

      showMessage(
        "success",
        `Product ${editingItem.isNew ? "created" : "updated"} successfully!`
      );
      setShowEditModal(false);
      setEditingItem(null);

      await Promise.all([loadProducts(currentPage), loadStockGroups()]);
    } catch (err) {
      console.error("Save error:", err);
      showMessage("error", err.message);
    } finally {
      setSaving(false);
    }
  };

  // ================= REFRESH & DELETE =================
  const handleRefresh = async () => {
    await Promise.all([loadProducts(currentPage), loadStockGroups()]);
    showMessage("success", "Data refreshed!");
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this item?")) return;

    try {
      if (!String(id).startsWith("new-")) {
        const res = await fetch(`${API_URL}/${id}`, { method: "DELETE" });
        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.error || "Failed to delete product");
        }
      }

      showMessage("success", "Item deleted successfully");
      await Promise.all([loadProducts(currentPage), loadStockGroups()]);
    } catch (err) {
      console.error("Delete error:", err);
      showMessage("error", `Failed to delete item: ${err.message}`);
    }
  };

  // ================= SORTING =================
  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDir("asc");
    }
  };

  const renderSortIcon = (column) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={13} style={{ opacity: 0.45, marginLeft: "4px" }} />;
    }
    return sortDir === "asc" ? (
      <ArrowUp size={13} style={{ color: "#818cf8", marginLeft: "4px" }} />
    ) : (
      <ArrowDown size={13} style={{ color: "#818cf8", marginLeft: "4px" }} />
    );
  };

  // ================= EXPORT TO EXCEL =================
  const handleExport = async () => {
    try {
      const params = new URLSearchParams({
        page: "1",
        per_page: "1000",
        sort_by: sortBy,
        sort_dir: sortDir,
      });
      if (search.trim()) params.set("search", search.trim());
      if (selectedStockGroup !== "all") {
        params.set("stock_group_id", selectedStockGroup);
      }

      const res = await fetch(`${API_URL}?${params.toString()}`);
      const data = await res.json();
      const productsArray = Array.isArray(data.items)
        ? data.items
        : Array.isArray(data)
        ? data
        : [];

      const exportData = productsArray.map((item) => ({
        ID: item.id || "",
        "Product Code": item.productCode || "",
        Name: item.name || "",
        Model: item.model || "",
        Type: item.type || "",
        "Stock Group": item.stockGroupName || "",
        Warranty: item.watts || "",
        Unit: item.unit || "NOS",
        "Buy Price": Number(item.buyPrice || 0),
        "Sell Price": Number(item.sellPrice || 0),
        "Stock Rate": Number(item.stockRate || 0),
        Quantity: Number(item.quantity || 0),
        "Stock Value": Number(
          item.stockValue ?? (item.stockRate || 0) * (item.quantity || 0)
        ).toFixed(2),
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Products");

      worksheet["!cols"] = [
        { wch: 8 },
        { wch: 15 },
        { wch: 28 },
        { wch: 16 },
        { wch: 15 },
        { wch: 18 },
        { wch: 12 },
        { wch: 10 },
        { wch: 12 },
        { wch: 12 },
        { wch: 12 },
        { wch: 10 },
        { wch: 14 },
      ];

      const excelBuffer = XLSX.write(workbook, {
        bookType: "xlsx",
        type: "array",
      });
      const file = new Blob([excelBuffer], {
        type: "application/octet-stream",
      });

      const date = new Date().toISOString().split("T")[0];
      saveAs(file, `Products_${date}.xlsx`);
      showMessage("success", "Export successful!");
    } catch (err) {
      console.error("Export error:", err);
      showMessage("error", "Failed to export");
    }
  };

  // ================= IMPORT FROM EXCEL =================
  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        if (jsonData.length === 0) {
          showMessage("error", "No data found in the file");
          return;
        }

        const processedItems = jsonData
          .map((row, index) => {
            const productCode = String(
              row["Product Code"] || row["productCode"] || row["Code"] || ""
            ).trim();
            const name = String(
              row["Name"] || row["name"] || row["Product"] || row["product"] || ""
            ).trim();
            const model = String(row["Model"] || row["model"] || "").trim();
            const type = String(row["Type"] || row["type"] || "").trim();
            const stockGroupName = String(
              row["Stock Group"] || row["stockGroup"] || row["stockGroupName"] || ""
            ).trim();
            const warranty =
              row["Warranty"] || row["watts"] || row["Warranty Period"] || "";
            const unit = String(row["Unit"] || row["unit"] || "NOS")
              .trim()
              .toUpperCase();
            const buyPrice = parseFloat(
              row["Buy Price"] || row["buyPrice"] || row["BuyPrice"] || 0
            );
            const sellPrice = parseFloat(
              row["Sell Price"] || row["sellPrice"] || row["SellPrice"] || 0
            );
            const stockRate = parseFloat(
              row["Stock Rate"] || row["stockRate"] || row["Rate"] || 0
            );
            const quantity = parseInt(
              row["Quantity"] || row["quantity"] || row["Qty"] || 0,
              10
            );

            return {
              id: `import-${Date.now()}-${index}`,
              productCode,
              name,
              model,
              type,
              stockGroupName,
              watts: warranty,
              unit: unit || "NOS",
              buyPrice: Number.isNaN(buyPrice) ? 0 : buyPrice,
              sellPrice: Number.isNaN(sellPrice) ? 0 : sellPrice,
              stockRate: Number.isNaN(stockRate) ? 0 : stockRate,
              quantity: Number.isNaN(quantity) ? 0 : quantity,
              isNew: true,
              selected: true,
            };
          })
          .filter((item) => item.name);

        if (processedItems.length === 0) {
          showMessage(
            "error",
            "No valid items found in the file. Please ensure 'Name' column exists."
          );
          return;
        }

        setImportedItems(processedItems);
        setShowImportModal(true);
        setImportStats({ added: 0, updated: 0, skipped: 0 });
        e.target.value = "";
      } catch (err) {
        console.error("Import error:", err);
        showMessage("error", "Failed to import file: " + err.message);
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const processImportedItems = async () => {
    const itemsToProcess = importedItems.filter((item) => item.selected);
    if (itemsToProcess.length === 0) {
      showMessage("error", "No items selected for import");
      return;
    }

    setProcessingImport(true);
    try {
      const allProductsRes = await fetch(`${API_URL}?page=1&per_page=1000`);
      const allProductsData = await allProductsRes.json();
      const existingProducts = Array.isArray(allProductsData.items)
        ? allProductsData.items
        : [];

      let added = 0;
      let updated = 0;
      let skipped = 0;

      for (const importItem of itemsToProcess) {
        try {
          const existingItem = existingProducts.find((item) =>
            isSameProduct(item, importItem)
          );

          if (existingItem) {
            const importQty = parseInt(importItem.quantity, 10) || 0;
            const currentQty = parseInt(existingItem.quantity, 10) || 0;
            const newQty = currentQty + importQty;

            const updatePayload = { quantity: newQty };
            if (importItem.stockRate > 0) {
              updatePayload.stockRate = importItem.stockRate;
            }

            const updateRes = await fetch(`${API_URL}/${existingItem.id}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(updatePayload),
            });

            if (updateRes.ok) {
              updated++;
            } else {
              skipped++;
            }
          } else {
            const newItem = {
              productCode: importItem.productCode || "",
              name: importItem.name,
              model: importItem.model || "",
              type: importItem.type || "",
              stockGroupName: importItem.stockGroupName || "",
              watts: importItem.watts || "",
              unit: importItem.unit || "NOS",
              buyPrice: parseFloat(importItem.buyPrice) || 0,
              sellPrice: parseFloat(importItem.sellPrice) || 0,
              stockRate: parseFloat(importItem.stockRate) || 0,
              quantity: parseInt(importItem.quantity, 10) || 0,
            };

            const createRes = await fetch(API_URL, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(newItem),
            });

            if (createRes.ok) {
              added++;
            } else {
              skipped++;
            }
          }
        } catch (itemError) {
          console.error("Error processing item:", itemError);
          skipped++;
        }
      }

      setImportStats({ added, updated, skipped });
      await Promise.all([loadProducts(currentPage), loadStockGroups()]);

      showMessage(
        "success",
        `Import completed!\n` +
          `Added: ${added} | Updated: ${updated} | Skipped: ${skipped}`
      );

      setTimeout(() => {
        setShowImportModal(false);
        setImportedItems([]);
      }, 2500);
    } catch (err) {
      showMessage("error", "Failed to process import: " + err.message);
    } finally {
      setProcessingImport(false);
    }
  };

  const toggleImportItem = (index) => {
    setImportedItems((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, selected: !item.selected } : item
      )
    );
  };

  const toggleAllImportItems = () => {
    const allSelected = importedItems.every((item) => item.selected);
    setImportedItems((prev) =>
      prev.map((item) => ({ ...item, selected: !allSelected }))
    );
  };

  // ================= PAGINATION =================
  const paginate = (pageNumber) => {
    if (pageNumber > 0 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
      loadProducts(pageNumber);
    }
  };

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      const newPage = currentPage - 1;
      setCurrentPage(newPage);
      loadProducts(newPage);
    }
  };

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      const newPage = currentPage + 1;
      setCurrentPage(newPage);
      loadProducts(newPage);
    }
  };

  const pageTotalQty = items.reduce(
    (sum, item) => sum + (parseInt(item.quantity, 10) || 0),
    0
  );
  const pageTotalStockValue = items.reduce(
    (sum, item) => sum + (parseFloat(item.stockValue) || 0),
    0
  );

  // ================= STYLES =================
  const modalStyles = {
    overlay: {
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0, 0, 0, 0.72)",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      zIndex: 1000,
      padding: "16px",
    },
    content: {
      backgroundColor: "#1f2937",
      padding: "24px",
      borderRadius: "10px",
      width: "100%",
      maxWidth: "740px",
      maxHeight: "88vh",
      overflowY: "auto",
      border: "1px solid #374151",
    },
    largeContent: {
      backgroundColor: "#1f2937",
      padding: "24px",
      borderRadius: "10px",
      width: "100%",
      maxWidth: "960px",
      maxHeight: "88vh",
      overflowY: "auto",
      border: "1px solid #374151",
    },
    modalHeader: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "18px",
      paddingBottom: "12px",
      borderBottom: "1px solid #374151",
    },
    modalTitle: {
      fontSize: "20px",
      fontWeight: "600",
      color: "#f9fafb",
      margin: 0,
      display: "flex",
      alignItems: "center",
      gap: "8px",
    },
    closeButton: {
      background: "none",
      border: "none",
      color: "#9ca3af",
      cursor: "pointer",
      padding: "4px",
      borderRadius: "4px",
    },
    formGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
      gap: "14px 16px",
    },
    formGroup: {
      marginBottom: "0",
      minWidth: 0,
    },
    labelRow: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      minHeight: "20px",
      marginBottom: "6px",
    },
    label: {
      display: "block",
      marginBottom: "6px",
      color: "#9ca3af",
      fontSize: "13px",
      fontWeight: "500",
      lineHeight: "20px",
    },
    input: {
      width: "100%",
      height: "40px",
      boxSizing: "border-box",
      padding: "8px 12px",
      backgroundColor: "#111827",
      border: "1px solid #374151",
      color: "#fff",
      borderRadius: "6px",
      fontSize: "14px",
      outline: "none",
    },
    readOnlyField: {
      width: "100%",
      height: "40px",
      boxSizing: "border-box",
      padding: "0 12px",
      display: "flex",
      alignItems: "center",
      backgroundColor: "#111827",
      border: "1px solid #374151",
      color: "#4ade80",
      fontWeight: "600",
      borderRadius: "6px",
      fontSize: "14px",
    },
    modalFooter: {
      display: "flex",
      justifyContent: "flex-end",
      gap: "10px",
      marginTop: "20px",
      paddingTop: "16px",
      borderTop: "1px solid #374151",
    },
    importTable: {
      width: "100%",
      borderCollapse: "collapse",
      marginTop: "15px",
    },
    importTh: {
      backgroundColor: "#374151",
      padding: "10px",
      textAlign: "left",
      color: "#f3f4f6",
      fontSize: "12px",
      position: "sticky",
      top: 0,
    },
    importTd: {
      padding: "10px",
      borderBottom: "1px solid #374151",
      color: "#f9fafb",
      fontSize: "13px",
    },
    checkbox: {
      width: "18px",
      height: "18px",
      cursor: "pointer",
      accentColor: "#6366f1",
    },
    statsContainer: {
      display: "flex",
      gap: "15px",
      marginTop: "15px",
      padding: "15px",
      backgroundColor: "#111827",
      borderRadius: "6px",
    },
    statBox: {
      flex: 1,
      textAlign: "center",
      padding: "10px",
      borderRadius: "4px",
    },
    statAdded: {
      backgroundColor: "rgba(22, 163, 74, 0.2)",
      color: "#4ade80",
    },
    statUpdated: {
      backgroundColor: "rgba(99, 102, 241, 0.2)",
      color: "#818cf8",
    },
    statSkipped: {
      backgroundColor: "rgba(156, 163, 175, 0.2)",
      color: "#9ca3af",
    },
  };

  const paginationStyles = {
    container: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "12px",
      marginTop: "20px",
      padding: "10px 0",
    },
    info: {
      color: "#9ca3af",
      fontSize: "14px",
    },
    controls: {
      display: "flex",
      gap: "8px",
      alignItems: "center",
    },
    button: {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "8px 12px",
      backgroundColor: "#1f2937",
      border: "1px solid #374151",
      color: "#f9fafb",
      borderRadius: "6px",
      cursor: "pointer",
      fontSize: "14px",
      transition: "all 0.2s",
      minWidth: "40px",
    },
    activeButton: {
      backgroundColor: "#6366f1",
      borderColor: "#6366f1",
    },
    disabledButton: {
      opacity: 0.5,
      cursor: "not-allowed",
    },
    pageNumbers: {
      display: "flex",
      gap: "4px",
    },
  };

  const styles = {
    container: {
      width: "100%",
      maxWidth: "100%",
      boxSizing: "border-box",
      padding: "16px 18px",
      backgroundColor: "#111827",
      border: "1px solid #1f2937",
      borderRadius: "12px",
      color: "#f9fafb",
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      overflowX: "hidden",
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "14px",
      marginBottom: "18px",
    },
    headerTitle: {
      display: "flex",
      alignItems: "center",
      gap: "12px",
    },
    title: {
      fontSize: "24px",
      fontWeight: "700",
      margin: "0 0 4px 0",
      display: "flex",
      alignItems: "center",
      gap: "10px",
    },
    subtitle: {
      margin: 0,
      fontSize: "13px",
      color: "#94a3b8",
    },
    refreshButton: {
      background: "#1e293b",
      border: "1px solid #334155",
      color: "#cbd5e1",
      cursor: "pointer",
      padding: "8px",
      borderRadius: "8px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    },
    kpiGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
      gap: "14px",
      marginBottom: "18px",
    },
    kpiCard: {
      background: "linear-gradient(145deg, #1e293b, #111827)",
      border: "1px solid #334155",
      borderRadius: "10px",
      padding: "14px 16px",
      boxSizing: "border-box",
    },
    kpiLabel: {
      fontSize: "11.5px",
      color: "#94a3b8",
      fontWeight: "600",
      textTransform: "uppercase",
      letterSpacing: "0.4px",
      marginBottom: "6px",
    },
    kpiValue: {
      fontSize: "20px",
      fontWeight: "700",
      color: "#f8fafc",
    },
    tabBar: {
      display: "flex",
      gap: "10px",
      marginBottom: "20px",
      borderBottom: "1px solid #334155",
      paddingBottom: "12px",
      flexWrap: "wrap",
    },
    tabBtn: {
      display: "inline-flex",
      alignItems: "center",
      gap: "8px",
      padding: "9px 16px",
      height: "38px",
      boxSizing: "border-box",
      borderRadius: "8px",
      border: "1px solid #334155",
      backgroundColor: "#1e293b",
      color: "#cbd5e1",
      cursor: "pointer",
      fontSize: "14px",
      fontWeight: "500",
    },
    tabBtnActive: {
      background: "linear-gradient(135deg, #6366f1, #4f46e5)",
      borderColor: "#4f46e5",
      color: "#ffffff",
      fontWeight: "600",
    },
    buttonGroup: {
      display: "flex",
      gap: "10px",
      flexWrap: "wrap",
      alignItems: "center",
    },
    button: {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "6px",
      height: "38px",
      boxSizing: "border-box",
      margin: 0,
      padding: "0 14px",
      borderRadius: "8px",
      backgroundColor: "#1e293b",
      color: "#f8fafc",
      border: "1px solid #334155",
      cursor: "pointer",
      fontSize: "13.5px",
      fontWeight: "600",
      lineHeight: 1,
      whiteSpace: "nowrap",
      transition: "all 0.2s",
    },
    primaryButton: {
      background: "linear-gradient(135deg, #6366f1, #4f46e5)",
      color: "#fff",
      border: "none",
    },
    groupButton: {
      background: "linear-gradient(135deg, #0d9488, #0f766e)",
      color: "#fff",
      border: "none",
    },
    saveButton: {
      background: "linear-gradient(135deg, #16a34a, #15803d)",
      color: "#fff",
      border: "none",
    },
    filterBar: {
      marginBottom: "18px",
      padding: "14px 16px",
      backgroundColor: "#1e293b",
      border: "1px solid #334155",
      borderRadius: "10px",
      display: "flex",
      gap: "12px",
      alignItems: "center",
      flexWrap: "wrap",
      boxSizing: "border-box",
    },
    searchWrapper: {
      position: "relative",
      flex: "1 1 260px",
      minWidth: "220px",
      maxWidth: "420px",
      boxSizing: "border-box",
    },
    searchIcon: {
      position: "absolute",
      left: "12px",
      top: "50%",
      transform: "translateY(-50%)",
      color: "#6b7280",
      pointerEvents: "none",
    },
    searchInput: {
      width: "100%",
      height: "40px",
      boxSizing: "border-box",
      padding: "8px 12px 8px 38px",
      backgroundColor: "#0f172a",
      border: "1px solid #334155",
      color: "#fff",
      borderRadius: "8px",
      fontSize: "14px",
      outline: "none",
    },
    selectControl: {
      height: "40px",
      boxSizing: "border-box",
      padding: "8px 12px",
      backgroundColor: "#0f172a",
      border: "1px solid #334155",
      color: "#f9fafb",
      borderRadius: "8px",
      fontSize: "14px",
      minWidth: "185px",
      outline: "none",
    },
    summaryPill: {
      marginLeft: "auto",
      padding: "8px 12px",
      backgroundColor: "#0f172a",
      border: "1px solid #334155",
      borderRadius: "8px",
      color: "#94a3b8",
      fontSize: "13px",
      whiteSpace: "nowrap",
      boxSizing: "border-box",
    },
    tableContainer: {
      width: "100%",
      maxWidth: "100%",
      boxSizing: "border-box",
      overflowX: "auto",
      borderRadius: "10px",
      border: "1px solid #334155",
      backgroundColor: "#0f172a",
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      backgroundColor: "#0f172a",
      minWidth: "1120px",
    },
    th: {
      backgroundColor: "#1e293b",
      padding: "10px 10px",
      textAlign: "left",
      color: "#e2e8f0",
      fontWeight: "600",
      fontSize: "12px",
      letterSpacing: "0.3px",
      borderBottom: "2px solid #334155",
      whiteSpace: "nowrap",
    },
    thSortable: {
      cursor: "pointer",
      userSelect: "none",
    },
    td: {
      padding: "9px 10px",
      borderTop: "1px solid #1e293b",
      color: "#f8fafc",
      fontSize: "13px",
      whiteSpace: "nowrap",
    },
    actionButtons: {
      display: "flex",
      gap: "8px",
      justifyContent: "center",
      alignItems: "center",
    },
    editButton: {
      background: "rgba(99, 102, 241, 0.12)",
      border: "1px solid rgba(99, 102, 241, 0.3)",
      cursor: "pointer",
      padding: "6px",
      borderRadius: "6px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "#818cf8",
    },
    deleteButton: {
      background: "rgba(239, 68, 68, 0.12)",
      border: "1px solid rgba(239, 68, 68, 0.3)",
      cursor: "pointer",
      padding: "6px",
      borderRadius: "6px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "#f87171",
    },
    message: {
      padding: "12px 20px",
      borderRadius: "6px",
      marginBottom: "18px",
      fontSize: "14px",
      fontWeight: "500",
      whiteSpace: "pre-line",
    },
    successMessage: {
      backgroundColor: "rgba(22, 163, 74, 0.2)",
      color: "#4ade80",
      border: "1px solid #16a34a",
    },
    errorMessage: {
      backgroundColor: "rgba(220, 38, 38, 0.2)",
      color: "#f87171",
      border: "1px solid #dc2626",
    },
    infoMessage: {
      backgroundColor: "rgba(59, 130, 246, 0.2)",
      color: "#60a5fa",
      border: "1px solid #3b82f6",
    },
    loadingOverlay: {
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      padding: "40px",
      color: "#9ca3af",
    },
    emptyState: {
      textAlign: "center",
      padding: "40px",
      color: "#9ca3af",
      fontStyle: "italic",
    },
    groupBadge: {
      display: "inline-block",
      padding: "3px 8px",
      borderRadius: "9999px",
      fontSize: "12px",
      fontWeight: "500",
      backgroundColor: "rgba(99, 102, 241, 0.18)",
      color: "#c7d2fe",
      border: "1px solid rgba(99, 102, 241, 0.35)",
    },
    unitBadge: {
      display: "inline-block",
      padding: "2px 7px",
      borderRadius: "4px",
      fontSize: "11.5px",
      fontWeight: "600",
      backgroundColor: "#374151",
      color: "#e5e7eb",
    },
  };

  return (
    <div style={styles.container}>
      {/* Stock Group Management Modal */}
      <StockGroupModal
        isOpen={showStockGroupModal}
        onClose={() => setShowStockGroupModal(false)}
        stockGroups={stockGroups}
        onGroupsChanged={async () => {
          await loadStockGroups();
          await loadProducts(currentPage);
        }}
      />

      {/* Add / Edit Item Modal */}
      {showEditModal && editingItem && (
        <div style={modalStyles.overlay}>
          <div style={modalStyles.content}>
            <div style={modalStyles.modalHeader}>
              <h2 style={modalStyles.modalTitle}>
                <Edit size={20} />
                {editingItem.isNew ? "Add New Product" : "Edit Product"}
              </h2>
              <button
                style={modalStyles.closeButton}
                onClick={() => {
                  setShowEditModal(false);
                  setEditingItem(null);
                }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={modalStyles.formGrid}>
              <div style={modalStyles.formGroup}>
                <label style={modalStyles.label}>Product Code</label>
                <input
                  style={modalStyles.input}
                  value={editingItem.productCode || ""}
                  onChange={(e) => handleEditChange("productCode", e.target.value)}
                  placeholder="e.g. 1158, 1205"
                />
              </div>

              <div style={modalStyles.formGroup}>
                <label style={modalStyles.label}>Product Name *</label>
                <input
                  style={modalStyles.input}
                  value={editingItem.name || ""}
                  onChange={(e) => handleEditChange("name", e.target.value)}
                  placeholder="e.g. 6X3 DINING TABLE MG/AC"
                />
              </div>

              <div style={modalStyles.formGroup}>
                <label style={modalStyles.label}>Model</label>
                <input
                  style={modalStyles.input}
                  value={editingItem.model || ""}
                  onChange={(e) => handleEditChange("model", e.target.value)}
                  placeholder="Enter model"
                />
              </div>

              <div style={modalStyles.formGroup}>
                <label style={modalStyles.label}>Type</label>
                <input
                  style={modalStyles.input}
                  value={editingItem.type || ""}
                  onChange={(e) => handleEditChange("type", e.target.value)}
                  placeholder="Enter type"
                />
              </div>

              <div style={modalStyles.formGroup}>
                <div style={modalStyles.labelRow}>
                  <label style={{ ...modalStyles.label, marginBottom: 0 }}>
                    Stock Group
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowInlineGroupForm((prev) => !prev)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#818cf8",
                      fontSize: "12px",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {showInlineGroupForm ? "Cancel" : "+ New Group"}
                  </button>
                </div>

                {showInlineGroupForm ? (
                  <div style={{ display: "flex", gap: "6px" }}>
                    <input
                      style={modalStyles.input}
                      value={inlineGroupName}
                      onChange={(e) => setInlineGroupName(e.target.value)}
                      placeholder="e.g. DINING TABLE"
                    />
                    <button
                      type="button"
                      onClick={handleInlineCreateGroup}
                      disabled={creatingInlineGroup}
                      style={{
                        ...styles.button,
                        ...styles.primaryButton,
                        height: "40px",
                        padding: "0 12px",
                      }}
                    >
                      {creatingInlineGroup ? "..." : "Add"}
                    </button>
                  </div>
                ) : (
                  <select
                    style={modalStyles.input}
                    value={editingItem.stockGroupId || ""}
                    onChange={(e) =>
                      handleEditChange("stockGroupId", e.target.value)
                    }
                  >
                    <option value="">-- Select Stock Group --</option>
                    {stockGroups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div style={modalStyles.formGroup}>
                <label style={modalStyles.label}>Warranty</label>
                <input
                  style={modalStyles.input}
                  value={editingItem.watts || ""}
                  onChange={(e) => handleEditChange("watts", e.target.value)}
                  placeholder="Enter warranty period"
                />
              </div>

              <div style={modalStyles.formGroup}>
                <div style={modalStyles.labelRow}>
                  <label style={{ ...modalStyles.label, marginBottom: 0 }}>
                    Unit
                  </label>
                  <button
                    type="button"
                    onClick={() => setCustomUnitMode((prev) => !prev)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#818cf8",
                      fontSize: "12px",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {customUnitMode ? "Use List" : "Custom Unit"}
                  </button>
                </div>
                {customUnitMode ? (
                  <input
                    style={modalStyles.input}
                    value={editingItem.unit || "NOS"}
                    onChange={(e) =>
                      handleEditChange("unit", e.target.value.toUpperCase())
                    }
                    placeholder="e.g. NOS, PCS, SET"
                  />
                ) : (
                  <select
                    style={modalStyles.input}
                    value={
                      DEFAULT_UNITS.includes(
                        (editingItem.unit || "NOS").toUpperCase()
                      )
                        ? (editingItem.unit || "NOS").toUpperCase()
                        : "NOS"
                    }
                    onChange={(e) => handleEditChange("unit", e.target.value)}
                  >
                    {DEFAULT_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div style={modalStyles.formGroup}>
                <label style={modalStyles.label}>Buy Price (₹)</label>
                <input
                  style={modalStyles.input}
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingItem.buyPrice}
                  onChange={(e) => handleEditChange("buyPrice", e.target.value)}
                  placeholder="0.00"
                />
              </div>

              <div style={modalStyles.formGroup}>
                <label style={modalStyles.label}>Sell Price (₹)</label>
                <input
                  style={modalStyles.input}
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingItem.sellPrice}
                  onChange={(e) => handleEditChange("sellPrice", e.target.value)}
                  placeholder="0.00"
                />
              </div>

              <div style={modalStyles.formGroup}>
                <label style={modalStyles.label}>Stock Rate (₹)</label>
                <input
                  style={modalStyles.input}
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingItem.stockRate}
                  onChange={(e) => handleEditChange("stockRate", e.target.value)}
                  placeholder="0.00"
                />
              </div>

              <div style={modalStyles.formGroup}>
                <label style={modalStyles.label}>Quantity</label>
                <input
                  style={modalStyles.input}
                  type="number"
                  min="0"
                  step="1"
                  value={editingItem.quantity}
                  onChange={(e) => handleEditChange("quantity", e.target.value)}
                  placeholder="0"
                />
              </div>

              <div style={modalStyles.formGroup}>
                <label style={modalStyles.label}>
                  Stock Value (Qty × Stock Rate)
                </label>
                <div style={modalStyles.readOnlyField}>
                  ₹{formatINR(editingItem.stockValue || 0)}
                </div>
              </div>
            </div>

            <div style={modalStyles.modalFooter}>
              <button
                style={{ ...styles.button }}
                onClick={() => {
                  setShowEditModal(false);
                  setEditingItem(null);
                }}
              >
                Cancel
              </button>
              <button
                style={{ ...styles.button, ...styles.primaryButton }}
                onClick={handleEditSave}
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingItem.isNew
                  ? "Create Product"
                  : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Items Modal */}
      {showImportModal && (
        <div style={modalStyles.overlay}>
          <div style={modalStyles.largeContent}>
            <div style={modalStyles.modalHeader}>
              <h2 style={modalStyles.modalTitle}>
                <Upload size={20} />
                Import Items ({importedItems.length} found)
              </h2>
              <button
                style={modalStyles.closeButton}
                onClick={() => {
                  setShowImportModal(false);
                  setImportedItems([]);
                }}
              >
                <X size={20} />
              </button>
            </div>

            {importStats.added > 0 ||
            importStats.updated > 0 ||
            importStats.skipped > 0 ? (
              <div style={modalStyles.statsContainer}>
                <div style={{ ...modalStyles.statBox, ...modalStyles.statAdded }}>
                  <div style={{ fontSize: "24px", fontWeight: "bold" }}>
                    {importStats.added}
                  </div>
                  <div style={{ fontSize: "12px" }}>Added</div>
                </div>
                <div
                  style={{ ...modalStyles.statBox, ...modalStyles.statUpdated }}
                >
                  <div style={{ fontSize: "24px", fontWeight: "bold" }}>
                    {importStats.updated}
                  </div>
                  <div style={{ fontSize: "12px" }}>Updated</div>
                </div>
                <div
                  style={{ ...modalStyles.statBox, ...modalStyles.statSkipped }}
                >
                  <div style={{ fontSize: "24px", fontWeight: "bold" }}>
                    {importStats.skipped}
                  </div>
                  <div style={{ fontSize: "12px" }}>Skipped</div>
                </div>
              </div>
            ) : (
              <>
                <p style={{ color: "#9ca3af", marginBottom: "15px" }}>
                  Select the items you want to import. Matching Product Code or
                  matching product attributes will increment existing stock
                  quantity.
                </p>

                <div style={{ maxHeight: "400px", overflow: "auto" }}>
                  <table style={modalStyles.importTable}>
                    <thead>
                      <tr>
                        <th style={modalStyles.importTh}>
                          <input
                            type="checkbox"
                            checked={importedItems.every((item) => item.selected)}
                            onChange={toggleAllImportItems}
                            style={modalStyles.checkbox}
                          />
                        </th>
                        <th style={modalStyles.importTh}>Product Code</th>
                        <th style={modalStyles.importTh}>Name</th>
                        <th style={modalStyles.importTh}>Stock Group</th>
                        <th style={modalStyles.importTh}>Unit</th>
                        <th style={modalStyles.importTh}>Buy Price</th>
                        <th style={modalStyles.importTh}>Sell Price</th>
                        <th style={modalStyles.importTh}>Stock Rate</th>
                        <th style={modalStyles.importTh}>Quantity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importedItems.map((item, index) => (
                        <tr key={item.id}>
                          <td style={modalStyles.importTd}>
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={() => toggleImportItem(index)}
                              style={modalStyles.checkbox}
                            />
                          </td>
                          <td style={modalStyles.importTd}>
                            {item.productCode || "-"}
                          </td>
                          <td style={modalStyles.importTd}>{item.name || "-"}</td>
                          <td style={modalStyles.importTd}>
                            {item.stockGroupName || "-"}
                          </td>
                          <td style={modalStyles.importTd}>
                            {item.unit || "NOS"}
                          </td>
                          <td style={modalStyles.importTd}>
                            ₹{item.buyPrice.toFixed(2)}
                          </td>
                          <td style={modalStyles.importTd}>
                            ₹{item.sellPrice.toFixed(2)}
                          </td>
                          <td style={modalStyles.importTd}>
                            ₹{item.stockRate.toFixed(2)}
                          </td>
                          <td style={modalStyles.importTd}>{item.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={modalStyles.modalFooter}>
                  <button
                    style={{ ...styles.button }}
                    onClick={() => {
                      setShowImportModal(false);
                      setImportedItems([]);
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    style={{ ...styles.button, ...styles.primaryButton }}
                    onClick={processImportedItems}
                    disabled={processingImport}
                  >
                    {processingImport ? "Processing..." : "Import Selected Items"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Pending Bills Modal */}
      {showPendingBillsModal && (
        <div style={modalStyles.overlay}>
          <div style={{ ...modalStyles.content, maxWidth: "1000px" }}>
            <div style={modalStyles.modalHeader}>
              <h2 style={modalStyles.modalTitle}>
                <Clock size={20} />
                Pending Bills & Items
              </h2>
              <button
                style={modalStyles.closeButton}
                onClick={() => {
                  setShowPendingBillsModal(false);
                  setSelectedBill(null);
                  setBillItems([]);
                }}
              >
                <X size={20} />
              </button>
            </div>

            {loadingPendingBills ? (
              <div style={styles.loadingOverlay}>Loading pending bills...</div>
            ) : pendingBills.length === 0 ? (
              <div style={styles.emptyState}>No pending bills found</div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "300px 1fr",
                  gap: "20px",
                }}
              >
                <div
                  style={{
                    borderRight: "1px solid #374151",
                    paddingRight: "15px",
                  }}
                >
                  <h3
                    style={{
                      color: "#f9fafb",
                      fontSize: "14px",
                      marginBottom: "10px",
                    }}
                  >
                    Bills with Pending Items ({pendingBills.length})
                  </h3>
                  {pendingBills.map((bill) => (
                    <div
                      key={bill.id}
                      style={{
                        backgroundColor: "#374151",
                        padding: "15px",
                        borderRadius: "6px",
                        marginBottom: "10px",
                        cursor: "pointer",
                        border:
                          selectedBill?.id === bill.id
                            ? "2px solid #6366f1"
                            : "1px solid transparent",
                      }}
                      onClick={() => handleSelectBill(bill)}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: "5px",
                        }}
                      >
                        <span style={{ fontWeight: "600", color: "#f9fafb" }}>
                          {bill.billNumber}
                        </span>
                        <span style={{ color: "#9ca3af", fontSize: "11px" }}>
                          {formatDate(bill.createdAt)}
                        </span>
                      </div>
                      <div style={{ fontSize: "12px", color: "#9ca3af" }}>
                        Customer: {bill.customerName}
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#fbbf24",
                          marginTop: "5px",
                        }}
                      >
                        Pending Items: {bill.pendingItems}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  {selectedBill ? (
                    <>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "15px",
                        }}
                      >
                        <h3 style={{ color: "#f9fafb", fontSize: "14px", margin: 0 }}>
                          Items for Bill: {selectedBill.billNumber}
                        </h3>
                        <button
                          style={{
                            backgroundColor: "#6366f1",
                            color: "#fff",
                            border: "none",
                            padding: "6px 12px",
                            borderRadius: "4px",
                            cursor: "pointer",
                          }}
                          onClick={() => handleProcessBill(selectedBill.id)}
                          disabled={processingBill}
                        >
                          {processingBill ? "Processing..." : "Complete All Items"}
                        </button>
                      </div>

                      <table style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                          <tr>
                            <th style={modalStyles.importTh}>Product</th>
                            <th style={modalStyles.importTh}>Model</th>
                            <th style={modalStyles.importTh}>Quantity</th>
                            <th style={modalStyles.importTh}>Price</th>
                            <th style={modalStyles.importTh}>Total</th>
                            <th style={modalStyles.importTh}>Status</th>
                            <th style={modalStyles.importTh}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {billItems.map((item) => (
                            <tr key={item.id}>
                              <td style={modalStyles.importTd}>
                                {item.product_name}
                              </td>
                              <td style={modalStyles.importTd}>
                                {item.product_model}
                              </td>
                              <td style={modalStyles.importTd}>
                                {item.quantity}
                              </td>
                              <td style={modalStyles.importTd}>
                                ₹{item.sell_price}
                              </td>
                              <td style={modalStyles.importTd}>₹{item.total}</td>
                              <td style={modalStyles.importTd}>
                                <span
                                  style={{
                                    padding: "4px 8px",
                                    borderRadius: "4px",
                                    backgroundColor:
                                      item.item_status === "pending"
                                        ? "#b45309"
                                        : "#059669",
                                    color: "#fff",
                                    fontSize: "11px",
                                  }}
                                >
                                  {item.item_status}
                                </span>
                              </td>
                              <td style={modalStyles.importTd}>
                                {item.item_status === "pending" && (
                                  <button
                                    style={{
                                      backgroundColor: "#6366f1",
                                      color: "#fff",
                                      border: "none",
                                      padding: "4px 8px",
                                      borderRadius: "4px",
                                      cursor: "pointer",
                                      fontSize: "12px",
                                    }}
                                    onClick={() =>
                                      handleProcessBillItem(
                                        item.id,
                                        selectedBill.id
                                      )
                                    }
                                  >
                                    <CheckCircle
                                      size={14}
                                      style={{
                                        marginRight: "4px",
                                        display: "inline",
                                      }}
                                    />
                                    Complete
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  ) : (
                    <div style={styles.emptyState}>
                      Select a bill to view items
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Header */}
      <div style={styles.header}>
        <div>
          <div style={styles.headerTitle}>
            <h1 style={styles.title}>📦 Products Inventory</h1>
            <button
              style={styles.refreshButton}
              onClick={handleRefresh}
              title="Refresh"
            >
              <RefreshCw size={16} />
            </button>
          </div>
          <p style={styles.subtitle}>
            Kallingal Timbers &amp; Furniture • Manage product codes, stock groups, valuation rates &amp; reports
          </p>
        </div>

        <div style={styles.buttonGroup}>
          <button
            style={{ ...styles.button, ...styles.groupButton }}
            onClick={() => setShowStockGroupModal(true)}
          >
            <Layers size={16} /> Stock Groups
          </button>

          {activeTab === "inventory" && (
            <>
              <button style={styles.button} onClick={handleExport}>
                <Download size={16} /> Export
              </button>

              <label style={styles.button}>
                <Upload size={16} /> Import
                <input
                  type="file"
                  hidden
                  onChange={handleImport}
                  accept=".xlsx,.xls,.csv"
                />
              </label>

              <button
                style={{ ...styles.button, ...styles.primaryButton }}
                onClick={handleAddNewItem}
              >
                <Plus size={16} /> Add New
              </button>

              <button
                style={{ ...styles.button, ...styles.saveButton }}
                onClick={handleRefresh}
                disabled={saving}
              >
                <Save size={16} /> Refresh
              </button>
            </>
          )}
        </div>
      </div>

      {/* View Switcher Tabs */}
      <div style={styles.tabBar}>
        <button
          type="button"
          style={{
            ...styles.tabBtn,
            ...(activeTab === "inventory" ? styles.tabBtnActive : {}),
          }}
          onClick={() => setActiveTab("inventory")}
        >
          <Hash size={15} /> Products Inventory
        </button>

        <button
          type="button"
          style={{
            ...styles.tabBtn,
            ...(activeTab === "summary" ? styles.tabBtnActive : {}),
          }}
          onClick={() => setActiveTab("summary")}
        >
          <BarChart3 size={15} /> Stock Group Summary
        </button>
      </div>

      {message.text && (
        <div
          style={{
            ...styles.message,
            ...(message.type === "success"
              ? styles.successMessage
              : message.type === "error"
              ? styles.errorMessage
              : styles.infoMessage),
          }}
        >
          {message.text.split("\n").map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}

      {activeTab === "summary" ? (
        <StockGroupSummary stockGroups={stockGroups} />
      ) : (
        <>
          {/* KPI Summary Strip */}
          <div style={styles.kpiGrid}>
            <div style={{ ...styles.kpiCard, borderLeft: "4px solid #6366f1" }}>
              <div style={styles.kpiLabel}>Total Products</div>
              <div style={styles.kpiValue}>{inventoryStats.total_products}</div>
            </div>
            <div style={{ ...styles.kpiCard, borderLeft: "4px solid #0ea5e9" }}>
              <div style={styles.kpiLabel}>Total Stock Qty</div>
              <div style={styles.kpiValue}>{inventoryStats.total_quantity}</div>
            </div>
            <div style={{ ...styles.kpiCard, borderLeft: "4px solid #16a34a" }}>
              <div style={styles.kpiLabel}>Total Stock Value</div>
              <div style={{ ...styles.kpiValue, color: "#4ade80" }}>
                ₹{formatINR(inventoryStats.total_stock_value)}
              </div>
            </div>
            <div style={{ ...styles.kpiCard, borderLeft: "4px solid #14b8a6" }}>
              <div style={styles.kpiLabel}>Stock Groups</div>
              <div style={styles.kpiValue}>{stockGroups.length}</div>
            </div>
          </div>

          {/* Search, Stock Group Filter, Sort Controls */}
          <div style={styles.filterBar}>
            <div style={styles.searchWrapper}>
              <Search size={16} style={styles.searchIcon} />
              <input
                type="text"
                placeholder="Search by ID, code, name, model, type, group..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={styles.searchInput}
              />
            </div>

            <select
              style={styles.selectControl}
              value={selectedStockGroup}
              onChange={(e) => setSelectedStockGroup(e.target.value)}
              aria-label="Filter by Stock Group"
            >
              <option value="all">All Stock Groups</option>
              <option value="uncategorized">Uncategorized</option>
              {stockGroups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>

            <select
              style={styles.selectControl}
              value={`${sortBy}:${sortDir}`}
              onChange={(e) => {
                const [col, dir] = e.target.value.split(":");
                setSortBy(col);
                setSortDir(dir);
              }}
              aria-label="Sort products"
            >
              <option value="id:desc">Sort: Newest (ID)</option>
              <option value="productCode:asc">Product Code (A-Z)</option>
              <option value="productCode:desc">Product Code (Z-A)</option>
              <option value="name:asc">Name (A-Z)</option>
              <option value="name:desc">Name (Z-A)</option>
              <option value="quantity:desc">Quantity (High-Low)</option>
              <option value="quantity:asc">Quantity (Low-High)</option>
              <option value="stockValue:desc">Stock Value (High-Low)</option>
              <option value="stockValue:asc">Stock Value (Low-High)</option>
            </select>

            <div style={styles.summaryPill}>
              Page Qty: <strong style={{ color: "#f9fafb" }}>{pageTotalQty}</strong> |{" "}
              Page Stock Value:{" "}
              <strong style={{ color: "#4ade80" }}>
                ₹{formatINR(pageTotalStockValue)}
              </strong>
            </div>
          </div>

          <div style={styles.tableContainer}>
            {loading ? (
              <div style={styles.loadingOverlay}>Loading products...</div>
            ) : (
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>ID</th>
                    <th
                      style={{ ...styles.th, ...styles.thSortable }}
                      onClick={() => handleSort("productCode")}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center" }}>
                        Product Code {renderSortIcon("productCode")}
                      </span>
                    </th>
                    <th
                      style={{ ...styles.th, ...styles.thSortable }}
                      onClick={() => handleSort("name")}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center" }}>
                        Name {renderSortIcon("name")}
                      </span>
                    </th>
                    <th style={styles.th}>Model</th>
                    <th style={styles.th}>Type</th>
                    <th style={styles.th}>Stock Group</th>
                    <th style={styles.th}>Warranty</th>
                    <th style={styles.th}>Unit</th>
                    <th style={{ ...styles.th, textAlign: "right" }}>
                      Buy Price (₹)
                    </th>
                    <th style={{ ...styles.th, textAlign: "right" }}>
                      Sell Price (₹)
                    </th>
                    <th style={{ ...styles.th, textAlign: "right" }}>
                      Stock Rate (₹)
                    </th>
                    <th
                      style={{
                        ...styles.th,
                        ...styles.thSortable,
                        textAlign: "right",
                      }}
                      onClick={() => handleSort("quantity")}
                    >
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "flex-end",
                        }}
                      >
                        Quantity {renderSortIcon("quantity")}
                      </span>
                    </th>
                    <th
                      style={{
                        ...styles.th,
                        ...styles.thSortable,
                        textAlign: "right",
                      }}
                      onClick={() => handleSort("stockValue")}
                    >
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "flex-end",
                        }}
                      >
                        Stock Value (₹) {renderSortIcon("stockValue")}
                      </span>
                    </th>
                    <th style={{ ...styles.th, textAlign: "center" }}>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan="14" style={styles.emptyState}>
                        {search || selectedStockGroup !== "all"
                          ? "No products match your search or filter."
                          : "No products found. Click 'Add New' to get started."}
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id}>
                        <td style={styles.td}>
                          <span style={{ fontFamily: "monospace", color: "#9ca3af" }}>
                            #{item.id}
                          </span>
                        </td>

                        <td style={styles.td}>
                          <span style={{ fontFamily: "monospace", fontWeight: "600" }}>
                            {item.productCode || "-"}
                          </span>
                        </td>

                        <td style={styles.td}>{item.name || "-"}</td>

                        <td style={styles.td}>{item.model || "-"}</td>

                        <td style={styles.td}>{item.type || "-"}</td>

                        <td style={styles.td}>
                          {item.stockGroupName ? (
                            <span style={styles.groupBadge}>
                              {item.stockGroupName}
                            </span>
                          ) : (
                            <span style={{ color: "#6b7280" }}>-</span>
                          )}
                        </td>

                        <td style={styles.td}>{item.watts || "-"}</td>

                        <td style={styles.td}>
                          <span style={styles.unitBadge}>
                            {item.unit || "NOS"}
                          </span>
                        </td>

                        <td style={{ ...styles.td, textAlign: "right" }}>
                          ₹{formatINR(item.buyPrice)}
                        </td>

                        <td style={{ ...styles.td, textAlign: "right" }}>
                          ₹{formatINR(item.sellPrice)}
                        </td>

                        <td style={{ ...styles.td, textAlign: "right" }}>
                          {Number(item.stockRate) > 0
                            ? `₹${formatINR(item.stockRate)}`
                            : "—"}
                        </td>

                        <td style={{ ...styles.td, textAlign: "right" }}>
                          {item.quantity || 0} {item.unit || "NOS"}
                        </td>

                        <td
                          style={{
                            ...styles.td,
                            textAlign: "right",
                            color: Number(item.stockRate) > 0 ? "#4ade80" : "#9ca3af",
                            fontWeight: "600",
                          }}
                        >
                          {Number(item.stockRate) > 0
                            ? `₹${formatINR(item.stockValue)}`
                            : "—"}
                        </td>

                        <td style={styles.td}>
                          <div style={styles.actionButtons}>
                            <button
                              style={styles.editButton}
                              onClick={() => handleEditClick(item)}
                              title="Edit"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              style={styles.deleteButton}
                              onClick={() => handleDelete(item.id)}
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          {totalItems > 0 && (
            <div style={paginationStyles.container}>
              <div style={paginationStyles.info}>
                Showing page {currentPage} of {totalPages} | Total items:{" "}
                {totalItems}
              </div>

              <div style={paginationStyles.controls}>
                <button
                  onClick={goToPreviousPage}
                  disabled={currentPage === 1}
                  style={{
                    ...paginationStyles.button,
                    ...(currentPage === 1 ? paginationStyles.disabledButton : {}),
                  }}
                >
                  <ChevronLeft size={16} />
                </button>

                <div style={paginationStyles.pageNumbers}>
                  {[...Array(totalPages)].map((_, index) => {
                    const pageNumber = index + 1;
                    if (
                      pageNumber === 1 ||
                      pageNumber === totalPages ||
                      (pageNumber >= currentPage - 2 &&
                        pageNumber <= currentPage + 2)
                    ) {
                      return (
                        <button
                          key={pageNumber}
                          onClick={() => paginate(pageNumber)}
                          style={{
                            ...paginationStyles.button,
                            ...(currentPage === pageNumber
                              ? paginationStyles.activeButton
                              : {}),
                          }}
                        >
                          {pageNumber}
                        </button>
                      );
                    } else if (
                      pageNumber === currentPage - 3 ||
                      pageNumber === currentPage + 3
                    ) {
                      return (
                        <span
                          key={pageNumber}
                          style={{ color: "#9ca3af", padding: "0 4px" }}
                        >
                          ...
                        </span>
                      );
                    }
                    return null;
                  })}
                </div>

                <button
                  onClick={goToNextPage}
                  disabled={currentPage === totalPages}
                  style={{
                    ...paginationStyles.button,
                    ...(currentPage === totalPages
                      ? paginationStyles.disabledButton
                      : {}),
                  }}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
