import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Package,
  AlertTriangle,
  Boxes,
  Warehouse,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import api, { getApiError } from '../api';
import {
  ActionMenu,
  HorizontalBarList,
  KpiStatCard,
  PageHeader,
  StatusBadge,
  TablePagination,
} from '../components/ui';
import './OtherPages.css';

const pageConfig = {
  Categories: {
    endpoint: '/categories',
    icon: Package,
    eyebrow: 'CATALOG TAXONOMY',
    description: 'Organize and manage your product categories.',
    createPermission: 'categories.create',
    updatePermission: 'categories.update',
    deletePermission: 'categories.delete',
    fields: [
      { key: 'name', label: 'Category Name' },
      { key: 'description', label: 'Description' },
      { key: 'status', label: 'Status', type: 'status' },
    ],
  },
  Suppliers: {
    endpoint: '/suppliers',
    icon: Package,
    eyebrow: 'VENDOR DIRECTORY',
    description: 'Manage your suppliers and their contact information.',
    createPermission: 'suppliers.create',
    updatePermission: 'suppliers.update',
    deletePermission: 'suppliers.delete',
    fields: [
      { key: 'name', label: 'Supplier Name' },
      { key: 'contactName', label: 'Contact Person' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'status', label: 'Status', type: 'status' },
    ],
  },
  Warehouses: {
    endpoint: '/warehouses',
    icon: Warehouse,
    eyebrow: 'FACILITY NETWORK',
    description: 'View and manage your warehouse facilities.',
    createPermission: 'warehouses.create',
    updatePermission: 'warehouses.update',
    deletePermission: 'warehouses.delete',
    fields: [
      { key: 'name', label: 'Warehouse Name' },
      { key: 'code', label: 'Code' },
      { key: 'address', label: 'Address' },
      { key: 'status', label: 'Status', type: 'status' },
    ],
  },
  Locations: {
    endpoint: '/locations',
    icon: Warehouse,
    eyebrow: 'STORAGE HIERARCHY',
    description: 'Manage storage zones and bin locations inside warehouses.',
    createPermission: 'locations.create',
    updatePermission: 'locations.update',
    deletePermission: 'locations.delete',
    fields: [
      { key: 'fullName', label: 'Location ID' },
      { key: 'warehouse', label: 'Warehouse', type: 'warehouse' },
      { key: 'zone', label: 'Zone' },
      { key: 'row', label: 'Row', type: 'number' },
      { key: 'location', label: 'Position', type: 'number' },
      { key: 'level', label: 'Level', type: 'number' },
      { key: 'maxSize', label: 'Capacity (size units)', type: 'number' },
      { key: 'status', label: 'Status', type: 'status' },
    ],
  },
};

function displayRecord(page, item) {
  if (page === 'Categories') return { ...item, status: 'Active' };
  if (page === 'Suppliers' || page === 'Warehouses')
    return { ...item, status: item.active === false ? 'Inactive' : 'Active' };
  if (page === 'Locations') {
    const statusMap = {
      empty: 'Available',
      occupied: 'Occupied',
      upcoming: 'Upcoming',
      maintenance: 'Maintenance',
    };
    return { ...item, status: statusMap[item.status] || 'Available' };
  }
  return item;
}

function apiPayload(page, values) {
  if (page === 'Categories') return { name: values.name, description: values.description || '' };
  if (page === 'Suppliers')
    return {
      name: values.name,
      contactName: values.contactName,
      email: values.email,
      phone: values.phone,
      active: values.status !== 'Inactive',
    };
  if (page === 'Warehouses')
    return {
      name: values.name,
      code: values.code,
      address: values.address,
      active: values.status !== 'Inactive',
    };
  const statusMap = {
    Available: 'empty',
    Occupied: 'occupied',
    Upcoming: 'upcoming',
    Maintenance: 'maintenance',
  };
  return {
    fullName: values.fullName,
    warehouse: values.warehouse || undefined,
    zone: values.zone,
    row: Number(values.row),
    location: Number(values.location),
    level: Number(values.level),
    maxSize: Number(values.maxSize || 0),
    status: statusMap[values.status] || 'empty',
  };
}

function ReportsPage() {
  const [summary, setSummary] = useState(null);
  const [lowStock, setLowStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/reports/summary'), api.get('/reports/low-stock')])
      .then(([summaryResponse, lowStockResponse]) => {
        setSummary(summaryResponse.data.data);
        setLowStock(lowStockResponse.data.data);
      })
      .catch((requestError) => setError(getApiError(requestError)))
      .finally(() => setLoading(false));
  }, []);

  const movementBars = [
    {
      label: 'Stock received',
      value: summary?.stockIn?.quantity ?? 0,
      displayValue: `${Number(summary?.stockIn?.quantity ?? 0).toLocaleString('en-IN')} units`,
      secondary: `${summary?.stockIn?.count ?? 0} events`,
      color: 'linear-gradient(90deg, #10B981, #34D399)',
    },
    {
      label: 'Stock shipped',
      value: summary?.stockOut?.quantity ?? 0,
      displayValue: `${Number(summary?.stockOut?.quantity ?? 0).toLocaleString('en-IN')} units`,
      secondary: `${summary?.stockOut?.count ?? 0} events`,
      color: 'linear-gradient(90deg, #3B82F6, #6366F1)',
    },
    {
      label: 'Quarantined',
      value: summary?.quarantined?.quantity ?? 0,
      displayValue: `${Number(summary?.quarantined?.quantity ?? 0).toLocaleString('en-IN')} units`,
      secondary: `${summary?.quarantined?.count ?? 0} events`,
      color: 'linear-gradient(90deg, #F59E0B, #FBBF24)',
    },
    {
      label: 'Stock adjustments',
      value: summary?.adjustments?.quantity ?? 0,
      displayValue: `${Number(summary?.adjustments?.quantity ?? 0).toLocaleString('en-IN')} units`,
      secondary: `${summary?.adjustments?.count ?? 0} events`,
      color: 'linear-gradient(90deg, #8B5CF6, #EC4899)',
    },
  ];

  return (
    <div className="management-page">
      <PageHeader
        eyebrow="ANALYTICS & INSIGHTS"
        title="Reports & Analytics"
        subtitle="Live operational summary from your warehouse ledger."
      />

      {error && (
        <div className="data-error" role="alert">
          {error}
        </div>
      )}

      <div className="wf-kpi-grid inventory-kpi-gap">
        <KpiStatCard
          title="Total Products"
          value={summary?.productCount ?? '—'}
          subtitle="Products in catalog"
          icon={Package}
          tone="blue"
          loading={loading}
        />
        <KpiStatCard
          title="Available Stock Units"
          value={summary?.totalAvailableQuantity?.toLocaleString('en-IN') ?? '—'}
          subtitle="Across authorized warehouses"
          icon={Boxes}
          tone="emerald"
          loading={loading}
        />
        <KpiStatCard
          title="Low Stock Items"
          value={lowStock.length || 0}
          subtitle="At or below reorder level"
          icon={AlertTriangle}
          tone="amber"
          loading={loading}
        />
        <KpiStatCard
          title="Total Warehouses"
          value={summary?.warehouseCount ?? '—'}
          subtitle={`${summary?.locationCount ?? 0} configured locations`}
          icon={Warehouse}
          tone="violet"
          loading={loading}
        />
      </div>

      <div className="report-grid">
        <div className="report-left-stack">
          <HorizontalBarList
            title="Inventory Movements"
            subtitle="Recorded stock volume and event counts"
            items={movementBars}
          />

          <div className="report-panel">
            <h3>Quality &amp; Rejection Summary</h3>
            <p className="report-subtitle">GRN inspection outcomes from stored receipts</p>
            <div className="report-overview-row">
              <span>Rejected goods (includes damaged)</span>
              <strong>{summary?.quality?.rejected ?? 0} units</strong>
            </div>
            <div className="report-overview-row">
              <span>Damaged goods (subset of rejected)</span>
              <strong>{summary?.quality?.damaged ?? 0} units</strong>
            </div>
            <div className="report-overview-row">
              <span>Incorrect items</span>
              <strong>{summary?.quality?.incorrect ?? 0} units</strong>
            </div>
          </div>
        </div>

        <div className="report-panel">
          <h3>Low Stock Products</h3>
          <p className="report-subtitle">Compared with configured reorder levels</p>
          {lowStock.slice(0, 8).map((row) => (
            <div className="report-overview-row" key={row.item._id}>
              <div>
                <strong>{row.item.name}</strong>
                <small className="sku wf-inline-sku">{row.item.skuNumber}</small>
              </div>
              <div className="report-stock-right">
                <strong>
                  {row.availableQuantity} / {row.item.reorderLevel}
                </strong>
                <StatusBadge
                  status={row.availableQuantity === 0 ? 'Out of Stock' : 'Low Stock'}
                />
              </div>
            </div>
          ))}
          {!loading && lowStock.length === 0 && (
            <div className="report-overview-row">
              <span>No products currently need attention.</span>
              <StatusBadge status="In Stock" label="Healthy" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OtherPages({ activePage, permissions = [] }) {
  const config = pageConfig[activePage];
  const [records, setRecords] = useState([]);
  const [warehouseOptions, setWarehouseOptions] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadRecords = useCallback(async () => {
    if (!config) return;
    setLoading(true);
    setError('');
    try {
      if (activePage === 'Locations') {
        const [locationsResponse, warehousesResponse] = await Promise.all([
          api.get(config.endpoint),
          api.get('/warehouses'),
        ]);
        setWarehouseOptions(warehousesResponse.data.data);
        setRecords(
          locationsResponse.data.data.map((item) =>
            displayRecord(activePage, {
              ...item,
              warehouse: item.warehouse ? String(item.warehouse) : '',
            })
          )
        );
      } else {
        const { data } = await api.get(config.endpoint);
        setRecords(data.data.map((item) => displayRecord(activePage, item)));
      }
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [activePage, config]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  if (activePage === 'Reports') return <ReportsPage />;
  if (!config) return null;

  const Icon = config.icon;
  const canCreate = permissions.includes(config.createPermission);
  const canUpdate = permissions.includes(config.updatePermission);
  const canDelete = permissions.includes(config.deletePermission);
  const showActions = canUpdate || canDelete;
  const fields = config.fields;
  const filteredRecords = records.filter((record) =>
    fields.some((field) =>
      String(record[field.key] ?? '')
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  );
  const activeCount = records.filter((record) =>
    ['Active', 'Available', 'Occupied'].includes(record.status)
  ).length;
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedRecords = filteredRecords.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const openAddModal = () => {
    setEditing(null);
    setFormData(
      Object.fromEntries(
        fields.map((field) => [
          field.key,
          field.key === 'status' ? (activePage === 'Locations' ? 'Available' : 'Active') : '',
        ])
      )
    );
    setModalOpen(true);
  };
  const openEditModal = (record) => {
    setEditing(record);
    setFormData(Object.fromEntries(fields.map((field) => [field.key, record[field.key] ?? ''])));
    setModalOpen(true);
  };

  const saveRecord = async (event) => {
    event.preventDefault();
    const firstField = fields[0];
    if (!String(formData[firstField.key] ?? '').trim()) {
      setError(`${firstField.label} is required.`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = apiPayload(activePage, formData);
      if (editing) await api.put(`${config.endpoint}/${editing._id}`, payload);
      else await api.post(config.endpoint, payload);
      setModalOpen(false);
      await loadRecords();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = async (id) => {
    if (!window.confirm(`Delete this ${activePage.slice(0, -1).toLowerCase()}?`)) return;
    setError('');
    try {
      await api.delete(`${config.endpoint}/${id}`);
      await loadRecords();
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  };

  return (
    <div className="management-page">
      <PageHeader
        eyebrow={config.eyebrow}
        title={activePage}
        subtitle={config.description}
        actions={
          canCreate && (
            <button type="button" className="primary-btn" onClick={openAddModal}>
              <Plus size={17} /> Add {activePage.slice(0, -1)}
            </button>
          )
        }
      />

      {error && (
        <div className="data-error" role="alert">
          {error}
        </div>
      )}

      <div className="management-stats">
        <KpiStatCard
          title={`Total ${activePage}`}
          value={records.length}
          subtitle="Stored records"
          icon={Icon}
          tone="blue"
          loading={loading}
        />
        <KpiStatCard
          title="Active / Available"
          value={activeCount}
          subtitle="Currently operational"
          icon={CheckCircle2}
          tone="emerald"
          loading={loading}
        />
        <KpiStatCard
          title="Other Records"
          value={records.length - activeCount}
          subtitle="Inactive or maintenance"
          icon={Layers}
          tone="violet"
          loading={loading}
        />
      </div>

      <div className="management-table-card">
        <div className="management-table-heading">
          <div>
            <h3>All {activePage}</h3>
            <p>View, search, edit and manage company records.</p>
          </div>
          <div className="management-search">
            <Search size={16} />
            <input
              placeholder={`Search ${activePage.toLowerCase()}...`}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        <div className="management-table-wrap">
          <table className="management-table">
            <thead>
              <tr>
                {fields.map((field) => (
                  <th key={field.key}>{field.label}</th>
                ))}
                {showActions && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={fields.length + Number(showActions)} className="management-empty">
                    Loading…
                  </td>
                </tr>
              ) : filteredRecords.length ? (
                pagedRecords.map((record) => (
                  <tr key={record._id}>
                    {fields.map((field) => (
                      <td key={field.key}>
                        {field.type === 'status' ? (
                          <StatusBadge status={record[field.key]} />
                        ) : field.type === 'warehouse' ? (
                          warehouseOptions.find((warehouse) => warehouse._id === record.warehouse)
                            ?.name || '—'
                        ) : field.key === 'code' ? (
                          <span className="wf-sku-pill warehouse-id">
                            {record[field.key] || '—'}
                          </span>
                        ) : field.key === 'fullName' ? (
                          <span className="wf-sku-pill bin-location">
                            {record[field.key] || '—'}
                          </span>
                        ) : field.key === 'zone' ? (
                          <span className="bin-location wf-inline-sku">
                            {record[field.key] || '—'}
                          </span>
                        ) : (
                          record[field.key] || '—'
                        )}
                      </td>
                    ))}
                    {showActions && (
                      <td>
                        <ActionMenu
                          ariaLabel="Record actions"
                          items={[
                            canUpdate && {
                              label: 'Edit record',
                              icon: Pencil,
                              onClick: () => openEditModal(record),
                            },
                            canDelete && {
                              label: 'Delete record',
                              icon: Trash2,
                              danger: true,
                              onClick: () => deleteRecord(record._id),
                            },
                          ]}
                        />
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={fields.length + Number(showActions)} className="management-empty">
                    No records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="management-table-footer">
          <TablePagination
            page={currentPage}
            pageSize={pageSize}
            totalItems={filteredRecords.length}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            itemLabel={activePage.toLowerCase()}
          />
        </div>
      </div>

      {modalOpen && (
        <div className="management-modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="management-modal" onClick={(event) => event.stopPropagation()}>
            <div className="management-modal-heading">
              <div>
                <h2>
                  {editing ? 'Edit' : 'Add'} {activePage.slice(0, -1)}
                </h2>
                <p>Enter the details below.</p>
              </div>
              <button
                type="button"
                className="management-close"
                onClick={() => setModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveRecord}>
              {fields.map((field) => (
                <label className="management-form-field" key={field.key}>
                  <span>{field.label}</span>
                  {field.type === 'status' ? (
                    <select
                      value={formData[field.key] || ''}
                      onChange={(event) =>
                        setFormData({ ...formData, [field.key]: event.target.value })
                      }
                    >
                      {(activePage === 'Locations'
                        ? ['Available', 'Occupied', 'Upcoming', 'Maintenance']
                        : ['Active', 'Inactive']
                      ).map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  ) : field.type === 'warehouse' ? (
                    <select
                      value={formData[field.key] || ''}
                      onChange={(event) =>
                        setFormData({ ...formData, [field.key]: event.target.value })
                      }
                    >
                      <option value="">No warehouse assigned</option>
                      {warehouseOptions.map((warehouse) => (
                        <option key={warehouse._id} value={warehouse._id}>
                          {warehouse.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={field.type || 'text'}
                      min={field.type === 'number' ? 0 : undefined}
                      required={field === fields[0] || field.type === 'number'}
                      value={formData[field.key] || ''}
                      onChange={(event) =>
                        setFormData({ ...formData, [field.key]: event.target.value })
                      }
                      placeholder={`Enter ${field.label.toLowerCase()}`}
                    />
                  )}
                </label>
              ))}
              <div className="management-modal-actions">
                <button
                  type="button"
                  className="management-cancel-btn"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={saving}>
                  {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default OtherPages;
