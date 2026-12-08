import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Plus,
  Minus,
  Boxes,
  AlertTriangle,
  Package,
  XCircle,
  X,
  RefreshCw,
} from "lucide-react";
import "./Inventory.css";
import api, { getApiError } from "../api";
import {
  ActionMenu,
  KpiStatCard,
  PageHeader,
  ProductThumbnail,
  StatusBadge,
  TablePagination,
} from "../components/ui";

function Inventory({ searchTerm = "", permissions = [], warehouseId = "" }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");

  const [search, setSearch] = useState(searchTerm);
  const [filter, setFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedItem, setSelectedItem] = useState(null);
  const [modalActionMode, setModalActionMode] = useState("both");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [deductionKey, setDeductionKey] = useState("");
  const canAdjust = permissions.includes("inventory.adjust");
  const canIssue = permissions.includes("inventory.issue");

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [productsResponse, inventoryResponse] = await Promise.all([
        api.get("/products"),
        api.get("/inventory"),
      ]);
      const stockBySku = new Map(
        inventoryResponse.data.data.map((row) => [
          row._id,
          {
            available: Number(row.availableQuantity || 0),
            onHand: Number(row.onHandQuantity || 0),
            quarantined: Number(row.quarantinedQuantity || 0),
            locations: Array.isArray(row.locations) ? row.locations.filter(Boolean) : [],
          },
        ])
      );
      setItems(
        productsResponse.data.data.map((product) => ({
          id: product._id,
          name: product.name,
          category: product.department,
          sku: product.skuNumber,
          stock: stockBySku.get(product.skuNumber)?.available || 0,
          onHand: stockBySku.get(product.skuNumber)?.onHand || 0,
          quarantined: stockBySku.get(product.skuNumber)?.quarantined || 0,
          locations: stockBySku.get(product.skuNumber)?.locations || [],
          minimum: Number(product.reorderLevel || 0),
        }))
      );
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  // Receive search text from the top global search
  useEffect(() => {
    setSearch(searchTerm);
  }, [searchTerm]);

  const getStatus = (item) => {
    if (item.stock === 0) return "Out of Stock";
    if (item.minimum > 0 && item.stock <= item.minimum) return "Low Stock";
    return "In Stock";
  };

  const totalUnits = items.reduce((sum, item) => sum + item.stock, 0);
  const lowStock = items.filter((item) => getStatus(item) === "Low Stock").length;
  const outOfStock = items.filter((item) => item.stock === 0).length;
  const inStock = items.filter((item) => getStatus(item) === "In Stock").length;

  const categories = useMemo(
    () => ["All", ...new Set(items.map((item) => item.category).filter(Boolean))].sort(),
    [items]
  );

  // Search by product name, SKU or category
  const filteredItems = items.filter((item) => {
    const searchText = search.trim().toLowerCase();
    const matchesSearch =
      !searchText ||
      item.name.toLowerCase().includes(searchText) ||
      item.sku.toLowerCase().includes(searchText) ||
      String(item.category || "").toLowerCase().includes(searchText);
    const matchesFilter = filter === "All" || getStatus(item) === filter;
    const matchesCategory = categoryFilter === "All" || item.category === categoryFilter;
    return matchesSearch && matchesFilter && matchesCategory;
  });

  // Add or remove stock
  const updateStock = async (type) => {
    const amount = Number(quantity);
    setModalError("");

    if (!Number.isInteger(amount) || amount <= 0) {
      setModalError("Please enter a valid positive whole number.");
      return;
    }
    if (!reason.trim()) {
      setModalError("Enter a reason for this inventory change.");
      return;
    }
    if (type === "remove" && amount > selectedItem.stock) {
      setModalError("You cannot remove more stock than is available.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      if (type === "add") {
        const requestKey =
          deductionKey ||
          (globalThis.crypto?.randomUUID
            ? globalThis.crypto.randomUUID()
            : `stockin-${Date.now()}-${Math.random().toString(36).slice(2)}`);
        setDeductionKey(requestKey);
        await api.post(
          "/inventory/stock-in",
          {
            skuNumber: selectedItem.sku,
            quantity: amount,
            warehouseId,
            reason: reason.trim(),
          },
          { headers: { "Idempotency-Key": requestKey } }
        );
      } else {
        const { data } = await api.get("/pallets", {
          params: { skuNumber: selectedItem.sku },
        });
        let remaining = amount;
        const pallets = data.data
          .slice()
          .sort(
            (a, b) =>
              Number(b.contAvailable ?? b.cont ?? 0) -
              Number(a.contAvailable ?? a.cont ?? 0)
          );
        const deductionItems = [];
        for (const pallet of pallets) {
          if (remaining <= 0) break;
          const available = Number(pallet.contAvailable ?? pallet.cont ?? 0);
          const toRemove = Math.min(available, remaining);
          if (!toRemove) continue;
          deductionItems.push({ palletId: pallet._id, quantity: toRemove });
          remaining -= toRemove;
        }
        if (remaining > 0)
          throw new Error("Inventory changed while updating. Refresh and try again.");
        if (deductionItems.length > 100)
          throw new Error(
            "This deduction spans more than 100 pallets. Reduce the quantity and retry."
          );
        const requestKey =
          deductionKey ||
          (globalThis.crypto?.randomUUID
            ? globalThis.crypto.randomUUID()
            : `stockout-${Date.now()}-${Math.random().toString(36).slice(2)}`);
        setDeductionKey(requestKey);
        await api.post(
          "/inventory/stock-out/batch",
          {
            skuNumber: selectedItem.sku,
            items: deductionItems,
            reason: reason.trim(),
          },
          { headers: { "Idempotency-Key": requestKey } }
        );
      }
      await loadInventory();
      setSelectedItem(null);
      setQuantity("");
      setReason("");
      setDeductionKey("");
    } catch (requestError) {
      setModalError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const filterCounts = {
    All: items.length,
    "In Stock": inStock,
    "Low Stock": lowStock,
    "Out of Stock": outOfStock,
  };
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedItems = filteredItems.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const openStockModal = (item, mode = "both") => {
    setSelectedItem(item);
    setModalActionMode(mode);
    setQuantity("");
    setReason("");
    setDeductionKey("");
    setModalError("");
  };

  return (
    <section className="inventory-page">
      <PageHeader
        eyebrow="STOCK LEDGER"
        title="Inventory Overview"
        subtitle="Monitor live available, on-hand, and quarantined quantities across your authorized scope."
        actions={
          <button
            type="button"
            className="wf-secondary-btn"
            onClick={loadInventory}
            disabled={loading}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      {error && (
        <div className="data-error" role="alert">
          {error}
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="wf-kpi-grid inventory-kpi-gap">
        <KpiStatCard
          title="Total Available Units"
          value={totalUnits.toLocaleString("en-IN")}
          subtitle="Across displayed products"
          icon={Boxes}
          tone="blue"
          loading={loading}
        />
        <KpiStatCard
          title="Low Stock Items"
          value={lowStock}
          subtitle="At or below minimum stock"
          icon={AlertTriangle}
          tone="amber"
          loading={loading}
        />
        <KpiStatCard
          title="Out of Stock"
          value={outOfStock}
          subtitle="Zero available units"
          icon={XCircle}
          tone="red"
          loading={loading}
        />
        <KpiStatCard
          title="Tracked Products"
          value={items.length}
          subtitle={`${inStock} healthy SKUs`}
          icon={Package}
          tone="emerald"
          loading={loading}
        />
      </div>

      {/* STOCK MANAGEMENT */}
      <div className="panel inventory-management">
        <div className="inventory-toolbar">
          <div>
            <h3>Stock Management</h3>
            <p>Search by product, SKU, or category and filter by stock status.</p>
          </div>

          <div className="inventory-toolbar-controls">
            <select
              className="inventory-cat-select"
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setPage(1);
              }}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "All" ? "All categories" : cat}
                </option>
              ))}
            </select>

            <div className="inventory-search">
              <Search size={16} />
              <input
                type="text"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search product, SKU, category..."
              />
            </div>
          </div>
        </div>

        {/* STOCK FILTERS */}
        <div className="inventory-filters">
          {["All", "In Stock", "Low Stock", "Out of Stock"].map((status) => (
            <button
              type="button"
              key={status}
              className={filter === status ? "selected" : ""}
              onClick={() => {
                setFilter(status);
                setPage(1);
              }}
            >
              <span>{status}</span>
              <span className="inventory-filter-count">{filterCounts[status]}</span>
            </button>
          ))}
        </div>

        {/* INVENTORY TABLE */}
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>PRODUCT</th>
                <th>SKU</th>
                <th>CATEGORY</th>
                <th>AVAILABLE STOCK</th>
                <th>ON-HAND</th>
                <th>QUARANTINED</th>
                <th>MIN STOCK</th>
                <th>STATUS</th>
                {(canAdjust || canIssue) && <th>ACTION</th>}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canAdjust || canIssue ? 9 : 8} className="empty-inventory">
                    Loading inventory…
                  </td>
                </tr>
              ) : (
                filteredItems.length === 0 ? null : pagedItems.map((item) => {
                  const status = getStatus(item);
                  const meterMax = Math.max(item.minimum * 2, item.stock, 1);
                  const pct = Math.min(100, Math.round((item.stock / meterMax) * 100));
                  const barColor =
                    status === "Out of Stock"
                      ? "#EF4444"
                      : status === "Low Stock"
                        ? "#F59E0B"
                        : "#10B981";

                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="wf-product-cell">
                          <ProductThumbnail name={item.name} category={item.category} />
                          <div className="wf-product-cell-text">
                            <strong>{item.name}</strong>
                            <small>
                              {item.locations?.length ? (
                                <>
                                  Bin{" "}
                                  <span className="bin-location wf-inline-sku">
                                    {item.locations[0]}
                                  </span>
                                  {item.locations.length > 1 ? ` +${item.locations.length - 1}` : ""}
                                </>
                              ) : (
                                item.category || "General"
                              )}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="wf-sku-pill sku">{item.sku}</span>
                      </td>

                      <td>
                        <span className="wf-cat-pill">{item.category}</span>
                      </td>

                      <td>
                        <div className="wf-stock-meter">
                          <div className="wf-stock-meter-bar">
                            <span style={{ width: `${pct}%`, background: barColor }} />
                          </div>
                          <strong>{item.stock.toLocaleString("en-IN")}</strong>
                        </div>
                      </td>

                      <td className="wf-num-cell">{item.onHand.toLocaleString("en-IN")}</td>

                      <td className="wf-num-cell">{item.quarantined.toLocaleString("en-IN")}</td>

                      <td className="wf-num-cell">{item.minimum.toLocaleString("en-IN")}</td>

                      <td>
                        <StatusBadge status={status} />
                      </td>

                      {(canAdjust || canIssue) && (
                        <td>
                          <ActionMenu
                            ariaLabel={`Manage stock for ${item.name}`}
                            items={[
                              canAdjust && {
                                label: "Add stock",
                                icon: Plus,
                                onClick: () => openStockModal(item, "add"),
                              },
                              canIssue && {
                                label: "Remove items",
                                icon: Minus,
                                disabled: item.stock <= 0,
                                onClick: () => openStockModal(item, "remove"),
                              },
                            ]}
                          />
                        </td>
                      )}
                    </tr>
                  );
                })
              )}

              {!loading && filteredItems.length === 0 && (
                <tr>
                  <td colSpan={canAdjust || canIssue ? 9 : 8} className="empty-inventory">
                    No inventory items found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={currentPage}
          pageSize={pageSize}
          totalItems={filteredItems.length}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
          itemLabel="items"
        />
      </div>

      {/* UPDATE STOCK MODAL */}
      {selectedItem && (
        <div
          className="inventory-modal-overlay"
          onClick={() => {
            if (!saving) setSelectedItem(null);
          }}
        >
          <div className="inventory-modal" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="inventory-modal-close"
              aria-label="Close modal"
              onClick={() => {
                setSelectedItem(null);
                setQuantity("");
                setReason("");
                setDeductionKey("");
                setModalError("");
              }}
            >
              <X size={18} />
            </button>

            <div className="inventory-modal-head">
              <ProductThumbnail name={selectedItem.name} category={selectedItem.category} size="lg" />
              <div>
                <h2>
                  {modalActionMode === "add"
                    ? "Add Stock"
                    : modalActionMode === "remove"
                      ? "Remove Stock"
                      : "Update Stock"}
                </h2>
                <p>
                  {selectedItem.name} · <span className="wf-sku-pill sku">{selectedItem.sku}</span>
                </p>
              </div>
            </div>

            <div className="current-stock">
              <span>Current available stock</span>
              <strong>{selectedItem.stock.toLocaleString("en-IN")} units</strong>
            </div>

            {modalError && (
              <div className="data-error" role="alert">
                {modalError}
              </div>
            )}

            <label htmlFor="stock-quantity">Enter Quantity</label>
            <input
              id="stock-quantity"
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(event) => {
                setQuantity(event.target.value);
                setDeductionKey("");
              }}
              placeholder="Enter whole-number units"
            />

            <label htmlFor="stock-reason">Reason for change</label>
            <input
              id="stock-reason"
              type="text"
              maxLength={500}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setDeductionKey("");
              }}
              placeholder="For example: cycle count correction"
            />

            <div className="stock-modal-actions">
              {canAdjust && modalActionMode !== "remove" && (
                <button
                  className="stock-add-btn"
                  disabled={saving || !reason.trim()}
                  type="button"
                  onClick={() => updateStock("add")}
                >
                  <Plus size={16} />
                  Add Stock
                </button>
              )}

              {canIssue && modalActionMode !== "add" && (
                <button
                  className="stock-remove-btn"
                  disabled={saving || !reason.trim()}
                  type="button"
                  onClick={() => updateStock("remove")}
                >
                  <Minus size={16} />
                  Remove Stock
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default Inventory;
