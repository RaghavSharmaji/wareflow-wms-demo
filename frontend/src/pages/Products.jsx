import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Package,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import api, { getApiError } from '../api';
import {
  ActionMenu,
  KpiStatCard,
  PageHeader,
  ProductThumbnail,
  StatusBadge,
  TablePagination,
} from '../components/ui';

function mapProduct(item, stock = 0) {
  return {
    id: item._id,
    skuNumber: item.skuNumber,
    name: item.name,
    category: item.department,
    price: Number(item.price || 0),
    reorderLevel: Number(item.reorderLevel || 0),
    stock,
  };
}

function Products({ permissions = [] }) {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showForm, setShowForm] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    category: 'Electronics',
    price: '',
    stock: '',
    reorderLevel: '0',
  });
  const canCreate = permissions.includes('products.create');
  const canUpdate = permissions.includes('products.update');
  const canDelete = permissions.includes('products.delete');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [productResponse, inventoryResponse] = await Promise.all([
        api.get('/products'),
        api.get('/inventory'),
      ]);
      const inventoryBySku = new Map(
        inventoryResponse.data.data.map((row) => [row._id, Number(row.availableQuantity || 0)])
      );
      setProducts(
        productResponse.data.data.map((item) =>
          mapProduct(item, inventoryBySku.get(item.skuNumber) || 0)
        )
      );
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const getStatus = (product) =>
    product.stock === 0
      ? 'Out of Stock'
      : product.reorderLevel > 0 && product.stock <= product.reorderLevel
        ? 'Low Stock'
        : 'In Stock';

  const categories = useMemo(
    () => ['All', ...new Set(products.map((p) => p.category).filter(Boolean))].sort(),
    [products]
  );

  const filteredProducts = products.filter((product) => {
    const matchesSearch = `${product.name} ${product.skuNumber} ${product.category}`
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || product.category === categoryFilter;
    const matchesStatus = statusFilter === 'All' || getStatus(product) === statusFilter;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const resetForm = () => {
    setShowForm(false);
    setEditProduct(null);
    setForm({ name: '', category: 'Electronics', price: '', stock: '', reorderLevel: '0' });
  };

  const openEdit = (product) => {
    setEditProduct(product);
    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      stock: String(product.stock),
      reorderLevel: String(product.reorderLevel),
    });
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const price = Number(form.price);
    const reorderLevel = Number(form.reorderLevel);
    if (
      !form.name.trim() ||
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isInteger(reorderLevel) ||
      reorderLevel < 0
    ) {
      setError('Enter a product name, valid price, and whole-number reorder quantity of zero or more.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      if (editProduct) {
        await api.put(`/products/${editProduct.id}`, {
          name: form.name.trim(),
          department: form.category,
          price,
          reorderLevel,
        });
      } else {
        const skuNumber = `WMS-${Date.now().toString(36).toUpperCase()}`;
        await api.post('/products', {
          name: form.name.trim(),
          skuNumber,
          department: form.category,
          size: 0,
          price,
          reorderLevel,
        });
      }
      resetForm();
      await loadProducts();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (id) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;
    setError('');
    try {
      await api.delete(`/products/${id}`);
      await loadProducts();
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  };

  const inStockCount = products.filter((p) => getStatus(p) === 'In Stock').length;
  const lowStockCount = products.filter((p) => getStatus(p) === 'Low Stock').length;
  const outStockCount = products.filter((p) => p.stock === 0).length;
  const statusCounts = {
    All: products.length,
    'In Stock': inStockCount,
    'Low Stock': lowStockCount,
    'Out of Stock': outStockCount,
  };
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedProducts = filteredProducts.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  return (
    <div className="products-page">
      <PageHeader
        eyebrow="Catalog Management"
        title="Products"
        subtitle="Manage your company SKU catalog, pricing, and minimum reorder levels."
        actions={
          canCreate && (
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                setError('');
                setShowForm(true);
              }}
            >
              <Plus size={17} /> New Product
            </button>
          )
        }
      />

      {error && (
        <div className="data-error" role="alert">
          {error}
        </div>
      )}

      <div className="wf-kpi-grid inventory-kpi-gap">
        <KpiStatCard
          title="Total Products"
          value={products.length}
          subtitle="Active catalog SKUs"
          icon={Package}
          tone="blue"
          loading={loading}
        />
        <KpiStatCard
          title="In Stock"
          value={inStockCount}
          subtitle="Above reorder level"
          icon={CheckCircle2}
          tone="emerald"
          loading={loading}
        />
        <KpiStatCard
          title="Low Stock"
          value={lowStockCount}
          subtitle="At or below reorder level"
          icon={AlertTriangle}
          tone="amber"
          loading={loading}
        />
        <KpiStatCard
          title="Out of Stock"
          value={outStockCount}
          subtitle="Requires replenishment"
          icon={XCircle}
          tone="red"
          loading={loading}
        />
      </div>

      <div className="panel products-table-panel">
        <div className="products-toolbar">
          <div>
            <h3>All Products</h3>
            <p>
              Showing {filteredProducts.length} of {products.length} catalog items
            </p>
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
                  {cat === 'All' ? 'All categories' : cat}
                </option>
              ))}
            </select>
            <div className="search-box">
              <Search size={16} />
              <input
                placeholder="Search products, SKU..."
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
        </div>

        <div className="inventory-filters">
          {['All', 'In Stock', 'Low Stock', 'Out of Stock'].map((tabStatus) => (
            <button
              type="button"
              key={tabStatus}
              className={statusFilter === tabStatus ? 'selected' : ''}
              onClick={() => {
                setStatusFilter(tabStatus);
                setPage(1);
              }}
            >
              <span>{tabStatus}</span>
              <span className="inventory-filter-count">{statusCounts[tabStatus]}</span>
            </button>
          ))}
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>PRODUCT</th>
                <th>SKU</th>
                <th>CATEGORY</th>
                <th>PRICE</th>
                <th>AVAILABLE STOCK</th>
                <th>STATUS</th>
                {(canUpdate || canDelete) && <th>ACTIONS</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canUpdate || canDelete ? 7 : 6} className="data-empty">
                    Loading products…
                  </td>
                </tr>
              ) : (
                pagedProducts.map((product) => {
                  const status = getStatus(product);
                  return (
                    <tr key={product.id}>
                      <td>
                        <div className="wf-product-cell">
                          <ProductThumbnail name={product.name} category={product.category} />
                          <div className="wf-product-cell-text">
                            <strong>{product.name}</strong>
                            <small>Min reorder: {product.reorderLevel}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="wf-sku-pill sku">{product.skuNumber}</span>
                      </td>
                      <td>
                        <span className="wf-cat-pill">{product.category}</span>
                      </td>
                      <td className="wf-num-cell">₹{product.price.toLocaleString('en-IN')}</td>
                      <td>
                        <strong>{product.stock.toLocaleString('en-IN')}</strong>
                      </td>
                      <td>
                        <StatusBadge status={status} />
                      </td>
                      {(canUpdate || canDelete) && (
                        <td>
                          <ActionMenu
                            ariaLabel={`Actions for ${product.name}`}
                            items={[
                              canUpdate && {
                                label: 'Edit product',
                                icon: Pencil,
                                shortcut: '⌘E',
                                onClick: () => openEdit(product),
                              },
                              canDelete && {
                                label: 'Delete product',
                                icon: Trash2,
                                shortcut: '⌫',
                                danger: true,
                                onClick: () => deleteProduct(product.id),
                              },
                            ]}
                          />
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
              {!loading && filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={canUpdate || canDelete ? 7 : 6} className="data-empty">
                    No products found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={currentPage}
          pageSize={pageSize}
          totalItems={filteredProducts.length}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
          itemLabel="products"
        />
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={resetForm}>
          <div className="product-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>{editProduct ? 'Edit Product' : 'Add New Product'}</h2>
                <p>Enter the product details below.</p>
              </div>
              <button type="button" className="close-btn" onClick={resetForm}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <label>Product Name</label>
              <input
                required
                maxLength={120}
                placeholder="Enter product name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
              <label>Category / Department</label>
              <select
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              >
                <option>Electronics</option>
                <option>Accessories</option>
                <option>Furniture</option>
                <option>Clothing</option>
                <option>Other</option>
              </select>
              <label>Price (₹)</label>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                placeholder="Enter price"
                value={form.price}
                onChange={(event) => setForm({ ...form, price: event.target.value })}
              />
              <label>Minimum Stock / Reorder Level</label>
              <input
                required
                type="number"
                min="0"
                step="1"
                value={form.reorderLevel}
                onChange={(event) => setForm({ ...form, reorderLevel: event.target.value })}
              />
              <p className="form-note">
                Stock quantities are changed through Inventory or Receiving so every change is
                recorded in the movement ledger.
              </p>
              <div className="modal-actions">
                <button type="button" className="cancel-btn" onClick={resetForm}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={saving}>
                  {saving ? 'Saving…' : editProduct ? 'Update Product' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Products;
