import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Boxes,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Truck,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import api, { getApiError } from '../api';
import {
  HorizontalBarList,
  KpiStatCard,
  PageHeader,
  StatusBadge,
  TrendAreaChart,
} from '../components/ui';
import { BrandLogo } from '../components/BrandLogo';
import './SuperAdminDashboard.css';

const navGroups = [
  {
    label: 'PLATFORM',
    items: [['overview', 'Overview', LayoutDashboard]],
  },
  {
    label: 'TENANTS & USERS',
    items: [
      ['companies', 'Companies', Building2],
      ['users', 'All Users', Users],
    ],
  },
  {
    label: 'MONITORING',
    items: [
      ['products', 'Products Monitoring', Package],
      ['inventory', 'Inventory Monitoring', Boxes],
      ['orders', 'Orders Monitoring', ShoppingCart],
      ['warehouses', 'Warehouses', Warehouse],
      ['suppliers', 'Suppliers', Truck],
    ],
  },
  {
    label: 'GOVERNANCE',
    items: [
      ['reports', 'Global Reports', BarChart3],
      ['activity', 'Activity Logs', Activity],
      ['settings', 'Admin Settings', Settings],
    ],
  },
];

const allNavItems = navGroups.flatMap((group) => group.items);
const userTabs = [
  'Overview',
  'Products',
  'Inventory',
  'Orders',
  'Categories',
  'Suppliers',
  'Warehouses',
  'Locations',
  'Reports',
  'Recent Activity',
];
const resourceForTab = {
  Products: 'products',
  Inventory: 'inventory',
  Orders: 'orders',
  Categories: 'categories',
  Suppliers: 'suppliers',
  Warehouses: 'warehouses',
  Locations: 'locations',
  Reports: 'reports',
  'Recent Activity': 'activity',
};
const statsLabels = [
  ['totalUsers', 'Registered users', Users, 'blue'],
  ['activeUsers', 'Active users', UserCheck, 'emerald'],
  ['inactiveUsers', 'Inactive users', UserX, 'amber'],
  ['productCount', 'Products', Package, 'violet'],
  ['inventoryUnits', 'Inventory units', Boxes, 'blue'],
  ['orderCount', 'Orders', ShoppingCart, 'pink'],
  ['warehouseCount', 'Warehouses', Warehouse, 'emerald'],
  ['supplierCount', 'Suppliers', Truck, 'violet'],
  ['lowStockProducts', 'Low stock products', BarChart3, 'amber'],
];

function dateText(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('en-IN');
}

function displayValue(value) {
  if (value == null || value === '') return '—';
  if (Array.isArray(value)) return value.length ? `${value.length} items` : '—';
  if (typeof value === 'object') return value.name || value.email || value._id || '—';
  return String(value);
}

function Overview({ onOpenUsers, onOpenCompanies }) {
  const [overview, setOverview] = useState(null);
  const [pendingCompanies, setPendingCompanies] = useState([]);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [overviewResult, companiesResult] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/companies', { params: { page: 1, limit: 5, status: 'pending' } }).catch(() => null),
      ]);
      setOverview(overviewResult.data.data);
      setPendingCompanies(companiesResult?.data?.data || []);
      setPendingTotal(companiesResult?.data?.pagination?.total || 0);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = overview?.stats || {};
  const distributionItems = (overview?.inventoryDistribution || []).slice(0, 8).map((row) => ({
    label: row.department,
    value: Number(row.units || 0),
    displayValue: `${Number(row.units || 0).toLocaleString('en-IN')} units`,
    secondary: `${row.users} owner${row.users === 1 ? '' : 's'}`,
  }));

  return (
    <div className="sa-content">
      <PageHeader
        eyebrow="SYSTEM CONTROL"
        title="Super Admin Overview"
        subtitle="Live totals across WareFlow tenants, user accounts, and warehouse records."
        actions={
          <button type="button" className="sa-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      {error && (
        <div className="sa-error" role="alert">
          {error}
        </div>
      )}

      <div className="sa-stat-grid">
        {statsLabels.map(([key, label, Icon, tone]) => (
          <KpiStatCard
            key={key}
            title={label}
            value={Number(stats[key] || 0).toLocaleString('en-IN')}
            icon={Icon}
            tone={tone}
            loading={loading}
            onClick={key === 'totalUsers' ? onOpenUsers : undefined}
          />
        ))}
      </div>

      <div className="sa-chart-grid">
        <TrendAreaChart
          title="User registration trends"
          subtitle="Monthly registered accounts"
          values={overview?.trends?.users}
          accent="#3B82F6"
        />
        <TrendAreaChart
          title="User activity"
          subtitle="Daily sign-ins across the last 30 days"
          values={overview?.trends?.activity}
          accent="#10B981"
        />
        <TrendAreaChart
          title="Products added over time"
          subtitle="Monthly catalog additions"
          values={overview?.trends?.products}
          accent="#8B5CF6"
        />
        <TrendAreaChart
          title="Orders across WareFlow"
          subtitle="Monthly outbound order volume"
          values={overview?.trends?.orders}
          accent="#EC4899"
        />
      </div>

      <div className="sa-bottom-grid">
        <HorizontalBarList
          title="Inventory distribution"
          subtitle="Available units grouped by department"
          items={distributionItems}
          emptyMessage="No inventory records yet."
        />

        <section className="sa-panel sa-pending-card">
          <div className="sa-panel-heading">
            <div>
              <h3>Pending company approvals</h3>
              <p>{pendingTotal} tenant application{pendingTotal === 1 ? '' : 's'} awaiting activation</p>
            </div>
            <button type="button" className="wf-link-btn" onClick={onOpenCompanies}>
              Review all <ChevronRight size={14} />
            </button>
          </div>
          <div className="sa-pending-list">
            {pendingCompanies.map((company) => (
              <div className="sa-pending-row" key={company.id}>
                <div>
                  <strong>{company.name}</strong>
                  <small>
                    <span className="wf-mono-id">
                      {company.registration?.reference || company.slug}
                    </span>{' '}
                    · {company.email || 'No email'}
                  </small>
                </div>
                <StatusBadge status={company.registration?.status || company.status} />
              </div>
            ))}
            {!loading && pendingCompanies.length === 0 && (
              <div className="sa-empty">No pending company applications right now.</div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function CompanyManagement() {
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [reason, setReason] = useState('');
  const [reviewStatus, setReviewStatus] = useState('all');
  const [application, setApplication] = useState(null);
  const [loadingApplication, setLoadingApplication] = useState(false);
  const [applicationError, setApplicationError] = useState('');
  const [activationMode, setActivationMode] = useState(false);
  const [confirmRejection, setConfirmRejection] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/companies', {
        params: { page, limit: 25, search, status, reviewStatus },
      });
      setCompanies(data.data || []);
      setPagination(data.pagination || { page, pages: 1, total: 0 });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [page, search, status, reviewStatus]);

  useEffect(() => {
    load();
  }, [load]);

  const activate = async (event) => {
    event.preventDefault();
    if (!selectedCompany) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { data } = await api.post(`/admin/companies/${selectedCompany.id}/activate`, { reason });
      setNotice(data.message || `${selectedCompany.name} was activated.`);
      setSelectedCompany(null);
      setApplication(null);
      setActivationMode(false);
      setReason('');
      await load();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const openApplication = async (company) => {
    setError('');
    setApplicationError('');
    setNotice('');
    setReason('');
    setApplication(null);
    setActivationMode(false);
    setConfirmRejection(false);
    setSelectedCompany(company);
    setLoadingApplication(true);
    try {
      const response = await api.get(`/admin/companies/${company.id}/registration`);
      const payload = response.data?.data || response.data;
      if (!payload?.registration) {
        throw new Error('The admin API response did not include the registration record.');
      }
      setApplication(payload);
    } catch (requestError) {
      setApplication(null);
      setApplicationError(getApiError(requestError));
    } finally {
      setLoadingApplication(false);
    }
  };

  const reviewApplication = async (statusValue) => {
    if (!selectedCompany) return;
    const reviewReasons = {
      under_review: 'Application marked under review by Super Admin.',
      rejected: 'Application rejected by Super Admin.',
      verified: 'Application information verified by Super Admin.',
    };
    const reviewReason = reason.trim() || reviewReasons[statusValue];
    if (!reviewReason) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { data } = await api.post(`/admin/companies/${selectedCompany.id}/registration/review`, {
        status: statusValue,
        reason: reviewReason,
      });
      setNotice(data.message || `Application marked ${statusValue}.`);
      setSelectedCompany(null);
      setApplication(null);
      setActivationMode(false);
      setConfirmRejection(false);
      setReason('');
      await load();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sa-content">
      <PageHeader
        eyebrow="TENANT ADMINISTRATION"
        title="Companies"
        subtitle={`${pagination.total} companies · Review applications and activate pending workspaces.`}
        actions={
          <button className="sa-secondary" type="button" onClick={load} disabled={loading}>
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      {error && (
        <div className="sa-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="sa-notice" role="status">
          {notice}
        </div>
      )}

      <section className="sa-panel">
        <div className="sa-toolbar">
          <label className="sa-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => {
                setPage(1);
                setSearch(event.target.value);
              }}
              placeholder="Search company name, code, or email"
            />
          </label>
          <select
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
            aria-label="Filter companies by status"
          >
            <option value="all">All company statuses</option>
            <option value="pending">Pending</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </select>
          <select
            value={reviewStatus}
            onChange={(event) => {
              setPage(1);
              setReviewStatus(event.target.value);
            }}
            aria-label="Filter application review status"
          >
            <option value="all">All application statuses</option>
            <option value="pending">Application pending</option>
            <option value="under_review">Under review</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Company code</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Application</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((company) => (
                <tr key={company.id}>
                  <td>
                    <strong>{company.name}</strong>
                    {company.legalBusinessName && (
                      <small className="sa-company-detail">{company.legalBusinessName}</small>
                    )}
                    <small className="sa-company-detail">
                      ID: <span className="wf-mono-id">{company.id}</span>
                    </small>
                  </td>
                  <td>
                    <span className="wf-sku-pill product-code">{company.slug}</span>
                  </td>
                  <td>
                    {company.email || '—'}
                    {company.phone && <small className="sa-company-detail">{company.phone}</small>}
                  </td>
                  <td>
                    <StatusBadge status={company.status} />
                  </td>
                  <td>
                    {company.registration ? (
                      <>
                        <StatusBadge status={company.registration.status} />
                        <small className="sa-company-detail order-reference">
                          {company.registration.reference}
                        </small>
                      </>
                    ) : (
                      'Legacy company'
                    )}
                  </td>
                  <td>{dateText(company.createdAt)}</td>
                  <td>
                    {company.registration ? (
                      <button
                        type="button"
                        className="sa-primary"
                        onClick={() => openApplication(company)}
                      >
                        <UserCheck size={14} /> Review application
                      </button>
                    ) : company.status === 'pending' ? (
                      <button
                        type="button"
                        className="sa-primary"
                        onClick={() => {
                          setSelectedCompany(company);
                          setApplication(null);
                          setActivationMode(true);
                          setReason('');
                          setError('');
                        }}
                      >
                        <UserCheck size={14} /> Review &amp; activate
                      </button>
                    ) : (
                      <span className="sa-muted">No action</span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && !companies.length && (
                <tr>
                  <td colSpan="7" className="sa-empty">
                    No companies match these filters.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan="7" className="sa-empty">
                    Loading companies…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="sa-pagination">
          <span>
            Page {pagination.page || page} of {Math.max(1, pagination.pages || 1)}
          </span>
          <div>
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1 || loading}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= (pagination.pages || 1) || loading}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {selectedCompany && (
        <div
          className="sa-overlay"
          onClick={() => !saving && (setSelectedCompany(null), setApplication(null), setActivationMode(false))}
        >
          <form
            className="sa-modal"
            onClick={(event) => event.stopPropagation()}
            onSubmit={activationMode ? activate : (event) => event.preventDefault()}
          >
            <div className="sa-modal-heading">
              <div>
                <h2>
                  {activationMode
                    ? 'Activate company?'
                    : selectedCompany.registration
                      ? application
                        ? 'Review company application'
                        : loadingApplication
                          ? 'Loading company application'
                          : 'Application details unavailable'
                      : 'Activate company?'}
                </h2>
                <p>
                  {activationMode || !selectedCompany.registration
                    ? 'Activation lets this company’s existing active Company Admin select its workspace.'
                    : 'Private application details are required before this application can be reviewed.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                disabled={saving}
                onClick={() => {
                  setSelectedCompany(null);
                  setApplication(null);
                  setActivationMode(false);
                }}
              >
                <X size={18} />
              </button>
            </div>

            {selectedCompany.registration && !application && !activationMode && (
              <>
                {loadingApplication ? (
                  <p role="status">Loading application details…</p>
                ) : (
                  <div className="sa-error" role="alert">
                    {applicationError || 'Could not load the private application details.'}
                  </div>
                )}
                <div className="sa-modal-actions">
                  {!loadingApplication && (
                    <button
                      type="button"
                      className="sa-secondary"
                      onClick={() => openApplication(selectedCompany)}
                    >
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    className="sa-secondary"
                    onClick={() => {
                      setSelectedCompany(null);
                      setApplicationError('');
                      setActivationMode(false);
                    }}
                  >
                    Close
                  </button>
                </div>
              </>
            )}

            {application && !activationMode && (
              <>
                <div className="sa-company-review">
                  <strong>
                    Application{' '}
                    <span className="wf-sku-pill order-reference">
                      {application.registration.reference}
                    </span>
                  </strong>
                  <span>
                    Review status: <b>{application.registration.status}</b> · Email verification:{' '}
                    {application.registration.emailVerificationStatus}
                  </span>
                  <span>
                    Administrator: {application.registration.administrator?.name} ·{' '}
                    {application.registration.administrator?.designation}
                  </span>
                  <span>
                    {application.registration.administrator?.email} ·{' '}
                    {application.registration.administrator?.phone}
                  </span>
                  <span>
                    Business: {application.registration.businessType} ·{' '}
                    {application.registration.company?.industry || selectedCompany.industry}
                  </span>
                  <span>
                    Location: {application.registration.city}, {application.registration.state},{' '}
                    {application.registration.country} · {application.registration.postalCode}
                  </span>
                  <span>
                    Warehouse estimate: {application.registration.warehouseRequirements?.expectedWarehouses}{' '}
                    warehouses, {application.registration.warehouseRequirements?.approximateSkus} SKUs,{' '}
                    {application.registration.warehouseRequirements?.monthlyOrders} monthly orders,{' '}
                    {application.registration.warehouseRequirements?.employees} employees
                  </span>
                  <span>
                    Optional identifiers: GSTIN {application.registration.gstin || '—'} · PAN{' '}
                    {application.registration.pan || '—'} · CIN/LLPIN{' '}
                    {application.registration.cin || '—'} · Registration no.{' '}
                    {application.registration.businessRegistrationNumber || '—'}
                  </span>
                  <span>
                    Terms {application.registration.acceptance?.termsVersion} / Privacy{' '}
                    {application.registration.acceptance?.privacyVersion} accepted{' '}
                    {dateText(application.registration.acceptance?.acceptedAt)}
                  </span>
                </div>

                <label>
                  Review reason
                  <textarea
                    required
                    maxLength={500}
                    rows={3}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="Record what was reviewed or what needs follow-up"
                  />
                </label>
                {error && (
                  <div className="sa-error" role="alert">
                    {error}
                  </div>
                )}

                <div className="sa-modal-actions">
                  <button
                    type="button"
                    className="sa-secondary"
                    disabled={saving}
                    onClick={() => {
                      setSelectedCompany(null);
                      setApplication(null);
                      setActivationMode(false);
                    }}
                  >
                    Close
                  </button>
                  {!confirmRejection ? <button
                    type="button"
                    className="sa-secondary"
                    disabled={
                      saving ||
                      !['pending', 'under_review'].includes(application.registration.status)
                    }
                    onClick={() => {
                      setError('');
                      setConfirmRejection(true);
                    }}
                  >
                    Reject
                  </button> : <>
                    <span role="alert" className="sa-rejection-confirm">Reject this application? This cannot be undone.</span>
                    <button type="button" className="sa-secondary" disabled={saving} onClick={() => setConfirmRejection(false)}>No</button>
                    <button type="button" className="sa-danger" disabled={saving} onClick={() => reviewApplication('rejected')}>Yes, reject</button>
                  </>}
                  <button
                    type="button"
                    className="sa-secondary"
                    disabled={
                      saving || application.registration.status !== 'pending'
                    }
                    onClick={() => reviewApplication('under_review')}
                  >
                    Mark under review
                  </button>
                  <button
                    type="button"
                    className="sa-primary"
                    disabled={
                      saving ||
                      !reason.trim() ||
                      !['pending', 'under_review'].includes(application.registration.status)
                    }
                    onClick={() => reviewApplication('verified')}
                  >
                    Verify information
                  </button>
                  <button
                    type="button"
                    className="sa-primary"
                    disabled={
                      saving || !reason.trim() || application.registration.status !== 'verified'
                    }
                    onClick={() => {
                      setActivationMode(true);
                      setReason('');
                      setError('');
                    }}
                  >
                    Continue to activation
                  </button>
                </div>
              </>
            )}

            {(activationMode || (!application && !selectedCompany.registration)) && (
              <>
                <div className="sa-company-review">
                  <strong>{selectedCompany.name}</strong>
                  <span>{selectedCompany.legalBusinessName || selectedCompany.slug}</span>
                  <span>{selectedCompany.email || 'No company email on file'}</span>
                  <span>
                    Current status: <b>{selectedCompany.status}</b>
                  </span>
                </div>
                <label>
                  Activation reason
                  <textarea
                    required
                    maxLength={500}
                    rows={4}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="Record why this company is being activated"
                  />
                </label>
                {error && (
                  <div className="sa-error" role="alert">
                    {error}
                  </div>
                )}
                <div className="sa-modal-actions">
                  <button
                    type="button"
                    className="sa-secondary"
                    disabled={saving}
                    onClick={() => {
                      setSelectedCompany(null);
                      setApplication(null);
                      setActivationMode(false);
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="sa-primary"
                    disabled={saving || !reason.trim()}
                  >
                    {saving ? 'Activating…' : 'Confirm activation'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
}

function UserManagement({ onSelectUser }) {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('date');
  const [direction, setDirection] = useState('desc');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    accountStatus: 'active',
  });

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/admin/users', {
        params: { page, limit: 20, search, status, sort, direction },
      });
      setRows(data.data);
      setPagination(data.pagination);
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  }, [page, search, status, sort, direction]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setForm({ name: '', email: '', phone: '', password: '', accountStatus: 'active' });
    setModal({ type: 'create' });
  };
  const openEdit = (user) => {
    setForm({
      name: user.name,
      email: user.email,
      phone: user.phone,
      accountStatus: user.accountStatus === 'deleted' ? undefined : user.accountStatus,
    });
    setModal({ type: 'edit', user });
  };
  const openReset = (user) => {
    setForm({ password: '' });
    setModal({ type: 'reset', user });
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (modal.type === 'create') await api.post('/admin/users', form);
      if (modal.type === 'edit') await api.patch(`/admin/users/${modal.user.id}`, form);
      if (modal.type === 'reset')
        await api.post(`/admin/users/${modal.user.id}/reset-password`, { password: form.password });
      setModal(null);
      await load();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const setAccountStatus = async (user) => {
    if (user.accountStatus === 'deleted') return;
    const next = user.accountStatus === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/admin/users/${user.id}`, { accountStatus: next });
      await load();
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  };

  const removeUser = async (user) => {
    if (
      !window.confirm(
        `Mark ${user.name}'s account as deleted? Their warehouse records will be preserved for audit and recovery.`
      )
    )
      return;
    try {
      await api.delete(`/admin/users/${user.id}`);
      await load();
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  };

  return (
    <div className="sa-content">
      <PageHeader
        eyebrow="ACCOUNT ADMINISTRATION"
        title="All Users"
        subtitle={`${pagination.total} registered accounts across the platform`}
        actions={
          <button type="button" className="sa-primary" onClick={openCreate}>
            <UserPlus size={16} /> Create user
          </button>
        }
      />

      {error && (
        <div className="sa-error" role="alert">
          {error}
        </div>
      )}

      <section className="sa-panel">
        <div className="sa-toolbar">
          <label className="sa-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => {
                setPage(1);
                setSearch(event.target.value);
              }}
              placeholder="Search name, email or user ID"
            />
          </label>
          <select
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
          >
            <option value="all">All account states</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="deleted">Deleted</option>
          </select>
          <select
            value={`${sort}:${direction}`}
            onChange={(event) => {
              const [nextSort, nextDirection] = event.target.value.split(':');
              setSort(nextSort);
              setDirection(nextDirection);
            }}
          >
            <option value="date:desc">Newest registrations</option>
            <option value="date:asc">Oldest registrations</option>
            <option value="name:asc">Name A–Z</option>
            <option value="name:desc">Name Z–A</option>
            <option value="email:asc">Email A–Z</option>
            <option value="lastLoginAt:desc">Most recently active</option>
          </select>
        </div>

        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                <th>User ID</th>
                <th>User</th>
                <th>Phone</th>
                <th>Registered</th>
                <th>Status</th>
                <th>Products</th>
                <th>Inventory</th>
                <th>Orders</th>
                <th>Warehouses</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((user) => (
                <tr key={user.id}>
                  <td className="sa-id">{user.id}</td>
                  <td>
                    <button
                      type="button"
                      className="sa-user-link"
                      onClick={() => onSelectUser(user)}
                    >
                      <strong>{user.name}</strong>
                      <small>{user.email}</small>
                    </button>
                  </td>
                  <td>{user.phone || '—'}</td>
                  <td>{dateText(user.registeredAt)}</td>
                  <td>
                    <StatusBadge status={user.accountStatus} />
                  </td>
                  <td>{user.stats.products}</td>
                  <td>{Number(user.stats.inventoryUnits).toLocaleString('en-IN')}</td>
                  <td>{user.stats.orders}</td>
                  <td>{user.stats.warehouses}</td>
                  <td>
                    <div className="sa-actions">
                      <button type="button" title="View account" onClick={() => onSelectUser(user)}>
                        <Eye size={15} />
                      </button>
                      <button type="button" title="Edit account" onClick={() => openEdit(user)}>
                        <Pencil size={15} />
                      </button>
                      {user.accountStatus !== 'deleted' && (
                        <>
                          <button type="button" title="Reset password" onClick={() => openReset(user)}>
                            <KeyRound size={15} />
                          </button>
                          <button
                            type="button"
                            title={user.accountStatus === 'active' ? 'Deactivate' : 'Activate'}
                            onClick={() => setAccountStatus(user)}
                          >
                            {user.accountStatus === 'active' ? (
                              <UserX size={15} />
                            ) : (
                              <UserCheck size={15} />
                            )}
                          </button>
                          <button
                            type="button"
                            title="Soft-delete account"
                            onClick={() => removeUser(user)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan="10" className="sa-empty">
                    No users match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="sa-pagination">
          <span>
            Page {pagination.page || page} of {Math.max(1, pagination.pages || 1)}
          </span>
          <div>
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              disabled={page >= (pagination.pages || 1)}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {modal && (
        <div className="sa-overlay" onClick={() => setModal(null)}>
          <form
            className="sa-modal"
            onClick={(event) => event.stopPropagation()}
            onSubmit={submit}
          >
            <div className="sa-modal-heading">
              <div>
                <h2>
                  {modal.type === 'create'
                    ? 'Create user account'
                    : modal.type === 'edit'
                      ? 'Edit user'
                      : 'Reset user password'}
                </h2>
                <p>
                  {modal.type === 'reset'
                    ? 'The user must change this temporary password after signing in.'
                    : 'New accounts are always created as normal users.'}
                </p>
              </div>
              <button type="button" onClick={() => setModal(null)}>
                <X size={18} />
              </button>
            </div>
            {modal.type !== 'reset' ? (
              <>
                <label>
                  Full name
                  <input
                    required
                    minLength="2"
                    maxLength="80"
                    value={form.name || ''}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                  />
                </label>
                <label>
                  Email
                  <input
                    required
                    type="email"
                    value={form.email || ''}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                  />
                </label>
                <label>
                  Phone
                  <input
                    maxLength="40"
                    value={form.phone || ''}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  />
                </label>
                {modal.type === 'edit' && modal.user.accountStatus !== 'deleted' && (
                  <label>
                    Account status
                    <select
                      value={form.accountStatus}
                      onChange={(event) => setForm({ ...form, accountStatus: event.target.value })}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </label>
                )}
                {modal.type === 'create' && (
                  <label>
                    Temporary password
                    <input
                      required
                      type="password"
                      minLength="12"
                      maxLength="128"
                      value={form.password}
                      onChange={(event) => setForm({ ...form, password: event.target.value })}
                    />
                  </label>
                )}
              </>
            ) : (
              <label>
                Temporary password
                <input
                  required
                  autoComplete="new-password"
                  type="password"
                  minLength="12"
                  maxLength="128"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                />
              </label>
            )}
            <div className="sa-modal-actions">
              <button type="button" className="sa-secondary" onClick={() => setModal(null)}>
                Cancel
              </button>
              <button type="submit" className="sa-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function UserDetails({ user: initialUser, onBack, onViewDashboard }) {
  const [user, setUser] = useState(initialUser);
  const [tab, setTab] = useState('Overview');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [password, setPassword] = useState('');

  useEffect(() => {
    api
      .get(`/admin/users/${user.id}`)
      .then(({ data: result }) => setUser(result.data))
      .catch((requestError) => setError(getApiError(requestError)));
  }, [user.id]);

  const loadTab = useCallback(async () => {
    if (tab === 'Overview') {
      setData(user.stats);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data: result } = await api.get(
        `/admin/users/${user.id}/data/${resourceForTab[tab]}`
      );
      setData(result.data);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [tab, user.id, user.stats]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const resetPassword = async (event) => {
    event.preventDefault();
    try {
      await api.post(`/admin/users/${user.id}/reset-password`, { password });
      setResetOpen(false);
      setPassword('');
      setError('Password reset. User will be required to change it at next sign-in.');
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  };

  return (
    <div className="sa-content">
      <div className="sa-heading">
        <div>
          <button type="button" className="sa-back-link" onClick={onBack}>
            <ChevronLeft size={16} /> All users
          </button>
          <p className="sa-eyebrow">USER MANAGEMENT</p>
          <h1>{user.name}</h1>
          <p>
            {user.email} · <StatusBadge status={user.accountStatus} />
          </p>
          <p className="sa-muted">
            Summary covers{' '}
            {user.companies?.length
              ? `${user.companies.length} active compan${user.companies.length === 1 ? 'y' : 'ies'}: ${user.companies.map((company) => company.name).join(', ')}`
              : 'legacy records owned by this user only'}
            .
          </p>
        </div>
        <div className="sa-heading-actions">
          {user.accountStatus !== 'deleted' && (
            <button type="button" className="sa-secondary" onClick={() => setResetOpen(true)}>
              <KeyRound size={15} /> Reset password
            </button>
          )}
          <button type="button" className="sa-primary" onClick={() => onViewDashboard(user)}>
            <Eye size={15} /> View User Dashboard
          </button>
        </div>
      </div>

      {error && (
        <div className="sa-error" role="alert">
          {error}
        </div>
      )}

      <div className="sa-user-tabs">
        {userTabs.map((item) => (
          <button
            type="button"
            key={item}
            className={tab === item ? 'active' : ''}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {tab === 'Overview' ? (
        <div className="sa-user-overview">
          <section className="sa-panel sa-profile-card">
            <div className="sa-avatar">{user.name.slice(0, 1).toUpperCase()}</div>
            <div>
              <h2>{user.name}</h2>
              <p>{user.email}</p>
              <p>{user.phone || 'No phone on record'}</p>
              <StatusBadge status={user.accountStatus} />
            </div>
          </section>
          <div className="sa-stat-grid sa-user-stat-grid">
            {Object.entries(user.stats || {}).map(([key, value]) => (
              <div className="sa-stat-card" key={key}>
                <span className="sa-stat-label">{key.replaceAll(/([A-Z])/g, ' $1')}</span>
                <strong>{Number(value || 0).toLocaleString('en-IN')}</strong>
              </div>
            ))}
          </div>
          <section className="sa-panel sa-profile-facts">
            <div>
              <span>User ID</span>
              <strong className="wf-mono-id">{user.id}</strong>
            </div>
            <div>
              <span>Registered</span>
              <strong>{dateText(user.registeredAt)}</strong>
            </div>
            <div>
              <span>Last sign-in</span>
              <strong>{dateText(user.lastLoginAt)}</strong>
            </div>
            <div>
              <span>Account state</span>
              <strong>{user.accountStatus}</strong>
            </div>
          </section>
        </div>
      ) : (
        <DataView tab={tab} data={data} loading={loading} />
      )}

      {resetOpen && (
        <div className="sa-overlay">
          <form className="sa-modal" onSubmit={resetPassword}>
            <div className="sa-modal-heading">
              <div>
                <h2>Reset password</h2>
                <p>Temporary password is hashed and never returned by the API.</p>
              </div>
              <button type="button" onClick={() => setResetOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <label>
              Temporary password
              <input
                required
                type="password"
                minLength="12"
                maxLength="128"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <div className="sa-modal-actions">
              <button type="button" className="sa-secondary" onClick={() => setResetOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="sa-primary">
                Reset password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function DataView({ tab, data, loading }) {
  if (loading) return <div className="sa-panel sa-empty">Loading {tab.toLowerCase()}…</div>;
  if (tab === 'Reports')
    return (
      <div className="sa-stat-grid">
        {Object.entries(data || {}).map(([key, value]) => (
          <div className="sa-stat-card" key={key}>
            <span className="sa-stat-label">{key.replaceAll(/([A-Z])/g, ' $1')}</span>
            <strong>{Number(value || 0).toLocaleString('en-IN')}</strong>
          </div>
        ))}
      </div>
    );
  if (tab === 'Recent Activity') return <ActivityList events={data || []} />;
  const fields =
    {
      Products: [
        ['name', 'Product'],
        ['skuNumber', 'SKU'],
        ['department', 'Department'],
        ['price', 'Price'],
        ['reorderLevel', 'Reorder level'],
        ['date', 'Added'],
      ],
      Inventory: [
        ['skuNumber', 'SKU'],
        ['item', 'Product'],
        ['availableQuantity', 'Available units'],
        ['palletCount', 'Pallets'],
      ],
      Orders: [
        ['_id', 'Order ID'],
        ['status', 'Status'],
        ['items', 'Lines'],
        ['date', 'Date'],
      ],
      Categories: [
        ['name', 'Category'],
        ['description', 'Description'],
        ['createdAt', 'Created'],
      ],
      Suppliers: [
        ['name', 'Supplier'],
        ['contactName', 'Contact'],
        ['email', 'Email'],
        ['phone', 'Phone'],
        ['active', 'Active'],
      ],
      Warehouses: [
        ['name', 'Warehouse'],
        ['code', 'Code'],
        ['address', 'Address'],
        ['active', 'Active'],
      ],
      Locations: [
        ['fullName', 'Location'],
        ['warehouse', 'Warehouse ID'],
        ['zone', 'Zone'],
        ['row', 'Row'],
        ['location', 'Position'],
        ['level', 'Level'],
        ['status', 'Status'],
      ],
    }[tab] || [];

  return (
    <section className="sa-panel">
      <div className="sa-table-wrap">
        <table className="sa-table">
          <thead>
            <tr>
              {fields.map(([, label]) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(data || []).map((record, index) => (
              <tr key={record._id || index}>
                {fields.map(([key]) => (
                  <td key={key}>
                    {key === 'date' || key === 'createdAt' ? (
                      dateText(record[key])
                    ) : key === 'status' ? (
                      <StatusBadge status={record[key]} />
                    ) : ['skuNumber', '_id', 'code', 'warehouse', 'fullName', 'zone'].includes(
                        key
                      ) ? (
                      <span className="wf-sku-pill wf-mono-id">{displayValue(record[key])}</span>
                    ) : (
                      displayValue(record[key])
                    )}
                  </td>
                ))}
              </tr>
            ))}
            {!data?.length && (
              <tr>
                <td colSpan={fields.length} className="sa-empty">
                  No records for this user.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ActivityList({ events }) {
  return (
    <section className="sa-panel sa-activity-list">
      {events.length ? (
        events.map((event, index) => (
          <div className="sa-activity-row" key={`${event.type}-${event.at}-${index}`}>
            <span className="sa-activity-dot" />
            <div>
              <strong>{event.message}</strong>
              <small>
                {event.type} · {dateText(event.at)}
              </small>
            </div>
          </div>
        ))
      ) : (
        <div className="sa-empty">No activity records found.</div>
      )}
    </section>
  );
}

function UserDashboardPreview({ user, onReturn }) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/admin/users/${user.id}/dashboard`)
      .then(({ data }) => setPreview(data.data))
      .catch((requestError) => setError(getApiError(requestError)));
  }, [user.id]);

  return (
    <div className="sa-content">
      <div className="sa-readonly-banner">
        <ShieldCheck size={19} />
        <div>
          <strong>Read-only Super Admin view</strong>
          <span>
            You are viewing {user.name}&apos;s warehouse summary across{' '}
            {(preview?.companies || []).map((company) => company.name).join(', ') ||
              'legacy records owned by this user'}
            . No account switching or data edits are enabled here.
          </span>
        </div>
        <button type="button" onClick={onReturn}>
          Return to user details
        </button>
      </div>
      <div className="sa-heading">
        <div>
          <p className="sa-eyebrow">VIEWING USER ACCOUNT</p>
          <h1>{user.name}&apos;s Dashboard</h1>
          <p>{user.email}</p>
        </div>
      </div>
      {error && (
        <div className="sa-error" role="alert">
          {error}
        </div>
      )}
      <div className="sa-stat-grid">
        {Object.entries(preview?.stats || {}).map(([key, value]) => (
          <div className="sa-stat-card" key={key}>
            <span className="sa-stat-label">{key.replaceAll(/([A-Z])/g, ' $1')}</span>
            <strong>{Number(value || 0).toLocaleString('en-IN')}</strong>
          </div>
        ))}
      </div>
      <div className="sa-preview-grid">
        <section className="sa-panel">
          <h3>Low-stock alerts</h3>
          {(preview?.lowStock || []).map((row) => (
            <div className="sa-activity-row" key={row.item._id}>
              <div>
                <strong>
                  {row.item.name} · <span className="sku wf-mono-id">{row.item.skuNumber}</span>
                </strong>
                <small>
                  {row.availableQuantity} available · reorder at {row.item.reorderLevel}
                </small>
              </div>
            </div>
          ))}
          {preview && !preview.lowStock.length && (
            <div className="sa-empty">No low-stock alerts.</div>
          )}
        </section>
        <section className="sa-panel">
          <h3>Recent activity</h3>
          <ActivityList events={preview?.recentActivity || []} />
        </section>
      </div>
      <section className="sa-panel">
        <h3>Recent products</h3>
        <DataView tab="Products" data={preview?.products || []} />
      </section>
      <section className="sa-panel">
        <h3>Inventory overview</h3>
        <DataView tab="Inventory" data={preview?.inventory || []} />
      </section>
      <section className="sa-panel">
        <h3>Recent orders</h3>
        <DataView tab="Orders" data={preview?.orders || []} />
      </section>
    </div>
  );
}

function MonitorSection({ resource, title }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/admin/monitor/${resource}`)
      .then(({ data }) => setRows(data.data))
      .catch((requestError) => setError(getApiError(requestError)));
  }, [resource]);

  const visible = rows.filter((row) =>
    JSON.stringify(row).toLowerCase().includes(search.toLowerCase())
  );
  const keys =
    resource === 'products'
      ? ['ownerId', 'name', 'skuNumber', 'department', 'price', 'reorderLevel', 'date']
      : resource === 'inventory'
        ? ['ownerId', 'item', 'skuNumber', 'availableQuantity', 'palletCount']
        : resource === 'orders'
          ? ['ownerId', '_id', 'status', 'items', 'date']
          : resource === 'warehouses'
            ? ['ownerId', 'name', 'code', 'address', 'active']
            : ['ownerId', 'name', 'email', 'contactName', 'phone', 'active'];

  return (
    <div className="sa-content">
      <PageHeader
        eyebrow="GLOBAL MONITORING"
        title={title}
        subtitle={`${rows.length} records across all accounts`}
        actions={
          <label className="sa-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Filter visible records"
            />
          </label>
        }
      />

      {error && <div className="sa-error">{error}</div>}
      <section className="sa-panel">
        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                {keys.map((key) => (
                  <th key={key}>{key === 'ownerId' ? 'User' : key}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row, index) => (
                <tr key={row._id || index}>
                  {keys.map((key) => (
                    <td key={key}>
                      {key === 'date' ? (
                        dateText(row[key])
                      ) : key === 'status' ? (
                        <StatusBadge status={row[key]} />
                      ) : ['skuNumber', '_id', 'code'].includes(key) ? (
                        <span className="wf-sku-pill wf-mono-id">{displayValue(row[key])}</span>
                      ) : (
                        displayValue(row[key])
                      )}
                    </td>
                  ))}
                </tr>
              ))}
              {!visible.length && (
                <tr>
                  <td colSpan={keys.length} className="sa-empty">
                    No records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function GlobalActivity() {
  const [events, setEvents] = useState([]);
  const [users, setUsers] = useState([]);
  const [filters, setFilters] = useState({ userId: '', type: '', from: '', to: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/users', { params: { limit: 100, status: 'all' } })
      .then(({ data }) => setUsers(data.data))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setError('');
    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value)
      );
      const { data } = await api.get('/admin/activity', { params });
      setEvents(data.data);
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="sa-content">
      <PageHeader
        eyebrow="SYSTEM AUDIT"
        title="Activity Logs"
        subtitle="Registrations, product additions, orders, inventory changes, sign-ins, and admin actions."
        actions={
          <button type="button" className="sa-secondary" onClick={load}>
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      <div className="sa-filter-row">
        <select
          value={filters.userId}
          onChange={(event) => setFilters({ ...filters, userId: event.target.value })}
        >
          <option value="">All users</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name} · {user.email}
            </option>
          ))}
        </select>
        <select
          value={filters.type}
          onChange={(event) => setFilters({ ...filters, type: event.target.value })}
        >
          <option value="">All activity</option>
          <option value="user.registered">Registrations</option>
          <option value="user.login">Sign-ins</option>
          <option value="product.created">Products</option>
          <option value="order.created">Orders</option>
          <option value="inventory.stock-in">Manual stock-in</option>
          <option value="inventory.receipt">Goods receipts</option>
          <option value="inventory.quarantine">Quarantine</option>
          <option value="inventory.putaway">Putaway</option>
          <option value="inventory.reserve">Reservations</option>
          <option value="inventory.pick">Picking</option>
          <option value="inventory.release">Released stock</option>
          <option value="inventory.dispatch">Dispatches</option>
          <option value="inventory.stock-out">Legacy stock-out</option>
          <option value="inventory.adjustment">Stock adjustments</option>
          <option value="admin.action">Admin actions</option>
        </select>
        <label>
          From
          <input
            type="date"
            value={filters.from}
            onChange={(event) => setFilters({ ...filters, from: event.target.value })}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={filters.to}
            onChange={(event) => setFilters({ ...filters, to: event.target.value })}
          />
        </label>
      </div>
      {error && <div className="sa-error">{error}</div>}
      <ActivityList events={events} />
    </div>
  );
}

function AdminSettings({ user }) {
  return (
    <div className="sa-content">
      <PageHeader
        eyebrow="SUPER ADMIN ACCOUNT"
        title="Admin Settings"
        subtitle="Credential values stay on the backend and are not returned to this page."
      />
      <section className="sa-panel sa-settings-card">
        <ShieldCheck size={24} />
        <div>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
          <StatusBadge status="active" label="Super Admin account active" />
          <div className="sa-settings-note">
            <strong>Credential update procedure</strong>
            <ol>
              <li>
                Change <code>SUPER_ADMIN_PASSWORD</code> in <code>backend/.env</code>.
              </li>
              <li>
                From the backend folder, run <code>npm run superadmin:reset-password</code>.
              </li>
              <li>Sign in again with the new password.</li>
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}

function SuperAdminDashboard({ user, onLogout }) {
  const [section, setSection] = useState('overview');
  const [selectedUser, setSelectedUser] = useState(null);
  const [viewingUser, setViewingUser] = useState(null);
  const [userDetailsKey, setUserDetailsKey] = useState(0);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('wms.sa.sidebarCollapsed') === 'true'
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('wms.sa.sidebarCollapsed', String(next));
      return next;
    });
  };

  const selectNav = (key) => {
    setSelectedUser(null);
    setViewingUser(null);
    setSection(key);
    setMobileOpen(false);
  };

  const sectionTitle = allNavItems.find(([key]) => key === section)?.[1] || 'Overview';

  return (
    <div className={`sa-layout ${collapsed ? 'sa-sidebar-is-collapsed' : ''}`}>
      {mobileOpen && (
        <div
          className="wf-mobile-backdrop"
          role="presentation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`sa-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sa-sidebar-top">
          <div className="sa-brand">
            {collapsed ? (
              <BrandLogo variant="mark" surface="dark" size="sm" alt="WareFlow" />
            ) : (
              <div className="sa-brand-stack">
                <BrandLogo variant="full" surface="dark" size="md" />
                <span className="sa-brand-role-pill">SUPER ADMIN CONSOLE</span>
              </div>
            )}
          </div>
          <button
            type="button"
            className="wf-collapse-btn"
            onClick={toggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <button
            type="button"
            className="wf-mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="wf-sidebar-profile-card">
          <span className="sa-avatar-small">{user.name.slice(0, 2).toUpperCase()}</span>
          {!collapsed && (
            <div className="profile-copy">
              <strong>{user.name}</strong>
              <span>Super Admin</span>
            </div>
          )}
        </div>

        <nav className="sa-nav-scroll" aria-label="Super Admin navigation">
          {navGroups.map((group) => (
            <div className="sa-nav-group" key={group.label}>
              {!collapsed && <p className="sa-nav-label">{group.label}</p>}
              {group.items.map(([key, label, Icon]) => {
                const isActive = !selectedUser && !viewingUser && section === key;
                return (
                  <button
                    type="button"
                    key={key}
                    className={`sa-nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => selectNav(key)}
                    data-tooltip={collapsed ? label : undefined}
                    aria-label={label}
                  >
                    <Icon size={18} />
                    {!collapsed && <span>{label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sa-sidebar-bottom">
          <button
            type="button"
            className="sa-logout"
            onClick={onLogout}
            data-tooltip={collapsed ? 'Log out' : undefined}
            aria-label="Log out"
          >
            <LogOut size={17} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      <main className="sa-main">
        <header className="sa-topbar">
          <div className="sa-topbar-left">
            <button
              type="button"
              className="wf-hamburger-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div className="sa-breadcrumbs">
              <span>WareFlow</span>
              <ChevronRight size={14} />
              <span>Platform Admin</span>
              <ChevronRight size={14} />
              <strong>
                {viewingUser ? 'Read-only user view' : selectedUser ? selectedUser.name : sectionTitle}
              </strong>
            </div>
          </div>

          <div className="sa-topbar-right">
            <span className="sa-secure-badge">
              <ShieldCheck size={14} /> Protected admin session
            </span>

            <div className="wf-user-menu-wrap">
              <button
                type="button"
                className="wf-user-trigger"
                onClick={() => setProfileOpen((open) => !open)}
                aria-expanded={profileOpen}
              >
                <span className="wf-user-avatar">{user.name.slice(0, 2).toUpperCase()}</span>
                <span className="wf-user-meta">
                  <strong>{user.name}</strong>
                  <small>Super Admin</small>
                </span>
                <ChevronDown size={14} />
              </button>

              {profileOpen && (
                <div className="wf-popover-menu" onMouseLeave={() => setProfileOpen(false)}>
                  <div className="wf-popover-head">
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                    <span className="wf-role-chip">Platform Super Admin</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      selectNav('settings');
                      setProfileOpen(false);
                    }}
                  >
                    <Settings size={15} /> Admin Settings
                  </button>
                  <button type="button" className="wf-menu-danger" onClick={onLogout}>
                    <LogOut size={15} /> Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {viewingUser ? (
          <UserDashboardPreview user={viewingUser} onReturn={() => setViewingUser(null)} />
        ) : selectedUser ? (
          <UserDetails
            key={`${selectedUser.id}-${userDetailsKey}`}
            user={selectedUser}
            onBack={() => {
              setSelectedUser(null);
              setSection('users');
            }}
            onViewDashboard={setViewingUser}
          />
        ) : section === 'overview' ? (
          <Overview
            onOpenUsers={() => setSection('users')}
            onOpenCompanies={() => setSection('companies')}
          />
        ) : section === 'companies' ? (
          <CompanyManagement />
        ) : section === 'users' ? (
          <UserManagement
            onSelectUser={(item) => {
              setSelectedUser(item);
              setUserDetailsKey((value) => value + 1);
            }}
          />
        ) : ['products', 'inventory', 'orders', 'warehouses', 'suppliers'].includes(section) ? (
          <MonitorSection resource={section} title={sectionTitle} />
        ) : section === 'reports' ? (
          <div className="sa-content">
            <PageHeader
              eyebrow="GLOBAL REPORTING"
              title="Global Reports"
              subtitle="Platform-wide live totals and department inventory distribution are presented on Overview."
            />
            <section className="sa-panel">
              <div className="sa-empty">
                System-wide live statistics are available on Overview. Company operational reports
                are available in each company&apos;s Reports page to users with the required permission.
              </div>
            </section>
          </div>
        ) : section === 'activity' ? (
          <GlobalActivity />
        ) : (
          <AdminSettings user={user} />
        )}
      </main>
    </div>
  );
}

export default SuperAdminDashboard;
