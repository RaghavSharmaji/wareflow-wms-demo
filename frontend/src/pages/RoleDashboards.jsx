import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  Bell,
  Boxes,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ClipboardPlus,
  FileCheck2,
  Layers,
  MapPin,
  Package,
  Plus,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react';
import CompanyOnboarding from './CompanyOnboarding';
import {
  DonutBreakdownCard,
  HeroMetricCard,
  HorizontalBarList,
  KpiStatCard,
  ProductThumbnail,
  SegmentedPillChart,
  StatusBadge,
  StorageAvailabilityCard,
} from '../components/ui';
import './RoleDashboards.css';

const MOVEMENT_META = {
  'stock-in': { label: 'Stock added', tone: 'emerald', icon: ArrowDownRight },
  receipt: { label: 'Goods received', tone: 'emerald', icon: ClipboardPlus },
  'stock-out': { label: 'Stock issued', tone: 'blue', icon: Truck },
  dispatch: { label: 'Order dispatched', tone: 'blue', icon: Truck },
  quarantine: { label: 'Goods quarantined', tone: 'amber', icon: ShieldAlert },
  putaway: { label: 'Goods put away', tone: 'violet', icon: Layers },
  reserve: { label: 'Stock reserved', tone: 'blue', icon: Package },
  pick: { label: 'Stock picked', tone: 'violet', icon: ClipboardList },
  release: { label: 'Stock released', tone: 'pink', icon: Package },
  adjustment: { label: 'Stock adjusted', tone: 'violet', icon: Activity },
};

function fmtNum(val) {
  return val == null ? 'Unavailable' : Number(val).toLocaleString('en-IN');
}

function AnimatedValue({ value, fallback = '—' }) {
  const numericValue = value == null || value === '' ? null : Number(value);
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!Number.isFinite(numericValue)) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const frame = window.requestAnimationFrame(() => setDisplayValue(numericValue));
      return () => window.cancelAnimationFrame(frame);
    }
    let frame;
    const startedAt = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - startedAt) / 700);
      setDisplayValue(Math.round(numericValue * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [numericValue]);

  return <>{numericValue == null || !Number.isFinite(numericValue) ? fallback : Number(displayValue ?? 0).toLocaleString('en-IN')}</>;
}

function DashboardMetric({ icon: Icon, label, value, fallback, suffix = '', detail, onClick, tone = 'cyan' }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      className={`wf-control-metric wf-control-metric-${tone} ${onClick ? 'is-clickable' : ''}`}
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-label={onClick ? `${label}: ${value == null ? fallback : `${Number(value).toLocaleString('en-IN')}${suffix}`}` : undefined}
    >
      <span className="wf-control-metric-icon"><Icon size={16} aria-hidden="true" /></span>
      <span className="wf-control-metric-label">{label}</span>
      <strong className="wf-control-metric-value"><AnimatedValue value={value} fallback={fallback} />{value != null ? suffix : ''}</strong>
      <span className="wf-control-metric-detail">{detail}</span>
    </Tag>
  );
}

function StockAlertsCard({ lowStockItems, onNavigate, canViewInventory }) {
  return (
    <section className="wf-card wf-dash-card">
      <div className="wf-card-head">
        <div>
          <h3>Stock Alerts</h3>
          <p>Products at or below reorder threshold</p>
        </div>
        <span className="wf-head-icon wf-tone-amber">
          <Bell size={17} />
        </span>
      </div>

      <div className="wf-alert-list">
        {lowStockItems.slice(0, 5).map((product) => (
          <div className="wf-alert-item" key={product.id}>
            <span className={`wf-alert-indicator ${product.stock === 0 ? 'danger' : 'warning'}`} />
            <ProductThumbnail name={product.name} category={product.category} size="sm" />
            <div className="wf-alert-copy">
              <strong>{product.name}</strong>
              <p>
                <span className="sku wf-inline-sku">{product.skuNumber}</span> ·{' '}
                {product.stock === 0 ? 'Out of stock' : `${product.stock} left (min ${product.reorderLevel})`}
              </p>
            </div>
            <span className={`wf-alert-qty ${product.stock === 0 ? 'danger' : 'warning'}`}>
              {product.stock}
            </span>
          </div>
        ))}
        {lowStockItems.length === 0 && (
          <div className="wf-empty-box">
            <CheckCircle2 size={20} />
            <div>
              <strong>All stocked above reorder levels</strong>
              <p>Items falling to their minimum threshold will appear here automatically.</p>
            </div>
          </div>
        )}
      </div>

      {canViewInventory && (
        <button type="button" className="wf-subtle-btn" onClick={() => onNavigate('Inventory')}>
          Inspect inventory ledger <ArrowRight size={14} />
        </button>
      )}
    </section>
  );
}

function RecentActivityCard({ movements = [] }) {
  return (
    <section className="wf-card wf-dash-card">
      <div className="wf-card-head">
        <div>
          <h3>Recent Warehouse Activity</h3>
          <p>Latest recorded stock movements from the ledger</p>
        </div>
        <span className="wf-head-icon wf-tone-violet">
          <Activity size={17} />
        </span>
      </div>

      <div className="wf-activity-list">
        {movements.slice(0, 6).map((movement) => {
          const meta = MOVEMENT_META[movement.type] || {
            label: 'Inventory movement',
            tone: 'blue',
            icon: Package,
          };
          const Icon = meta.icon;
          return (
            <div className="wf-activity-item" key={movement._id || `${movement.skuNumber}-${movement.createdAt}`}>
              <span className={`wf-activity-badge wf-tone-${meta.tone}`}>
                <Icon size={16} />
              </span>
              <div className="wf-activity-copy">
                <strong>{meta.label}</strong>
                <p>
                  <span className="wf-inline-sku">{movement.skuNumber}</span> · {movement.quantity} units
                  {movement.reason ? ` · ${movement.reason}` : ''}
                </p>
              </div>
              <time>{new Date(movement.createdAt).toLocaleString('en-IN')}</time>
            </div>
          );
        })}

        {movements.length === 0 && (
          <div className="wf-empty-box">
            <Activity size={20} />
            <div>
              <strong>No inventory activity yet</strong>
              <p>Movements appear here after receiving, putaway, picking, or stock adjustments.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function ProductSnapshotTable({ products = [], canViewProducts, onNavigate }) {
  return (
    <section className="wf-card wf-dash-card">
      <div className="wf-card-head">
        <div>
          <h3>Product Stock Snapshot</h3>
          <p>Live available units, pricing, and reorder health</p>
        </div>
        {canViewProducts && (
          <button type="button" className="wf-link-btn" onClick={() => onNavigate('Products')}>
            View catalog <ArrowRight size={14} />
          </button>
        )}
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>PRODUCT</th>
              <th>SKU</th>
              <th>CATEGORY</th>
              <th>AVAILABLE</th>
              <th>PRICE</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {products.slice(0, 8).map((product) => {
              const target = Math.max(product.reorderLevel * 2, product.stock, 1);
              const pct = Math.min(100, Math.round((product.stock / target) * 100));
              const barColor =
                product.status === 'Out of Stock'
                  ? '#EF4444'
                  : product.status === 'Low Stock'
                    ? '#F59E0B'
                    : '#10B981';

              return (
                <tr key={product.id}>
                  <td>
                    <div className="wf-product-cell">
                      <ProductThumbnail name={product.name} category={product.category} size="sm" />
                      <div className="wf-product-cell-text">
                        <strong>{product.name}</strong>
                        <small>Min stock: {product.reorderLevel}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="wf-sku-pill">{product.skuNumber}</span>
                  </td>
                  <td>
                    <span className="wf-cat-pill">{product.category}</span>
                  </td>
                  <td>
                    <div className="wf-stock-meter">
                      <div className="wf-stock-meter-bar">
                        <span style={{ width: `${pct}%`, background: barColor }} />
                      </div>
                      <strong>{product.stock.toLocaleString('en-IN')}</strong>
                    </div>
                  </td>
                  <td>₹{product.price.toLocaleString('en-IN')}</td>
                  <td>
                    <StatusBadge status={product.status} />
                  </td>
                </tr>
              );
            })}
            {products.length === 0 && (
              <tr>
                <td colSpan="6" className="data-empty">
                  No products recorded in this company scope yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function StockSpotlightCard({
  products = [],
  inStockCount,
  lowStockCount,
  outOfStockCount,
  restockLabel = 'Restock Now',
  onRestock,
  onSelectProduct,
}) {
  const [pageIdx, setPageIdx] = useState(0);
  const perPage = 2;
  const maxPage = Math.max(0, Math.ceil(products.length / perPage) - 1);
  const safePage = Math.min(pageIdx, maxPage);
  const visibleProducts = products.slice(safePage * perPage, safePage * perPage + perPage);

  return (
    <section className="wf-card wf-stock-spotlight">
      <div className="wf-card-head wf-stock-head">
        <h3>Stock</h3>
        {onRestock && (
          <button type="button" className="wf-restock-pill" onClick={onRestock}>
            {restockLabel}
          </button>
        )}
      </div>

      <div className="wf-stock-summary-strip">
        <div className="wf-mini-kpi cream">
          <span>In Stock</span>
          <strong>{inStockCount.toLocaleString('en-IN')}</strong>
        </div>
        <div className="wf-mini-kpi lavender">
          <span>Out of Stock</span>
          <strong>{outOfStockCount.toLocaleString('en-IN')}</strong>
        </div>
        <div className="wf-mini-kpi blush">
          <span>Low Stock</span>
          <strong>{lowStockCount.toLocaleString('en-IN')}</strong>
        </div>
      </div>

      <div className="wf-stock-carousel-head">
        <button
          type="button"
          className="wf-circle-nav-btn"
          aria-label="Previous products"
          disabled={safePage <= 0}
          onClick={() => setPageIdx((idx) => Math.max(0, idx - 1))}
        >
          <ChevronLeft size={15} />
        </button>
        <span>All Products</span>
        <button
          type="button"
          className="wf-circle-nav-btn"
          aria-label="Next products"
          disabled={safePage >= maxPage}
          onClick={() => setPageIdx((idx) => Math.min(maxPage, idx + 1))}
        >
          <ChevronRight size={15} />
        </button>
      </div>

      <div className="wf-stock-cards-row">
        {visibleProducts.map((product) => {
          const primaryLocation = product.locations?.[0] || 'Catalog';
          return (
            <button
              type="button"
              key={product.id}
              className="wf-stock-item-tile"
              onClick={() => onSelectProduct?.(product)}
            >
              <div className="wf-stock-tile-badge">
                <span>{product.category || 'General'}</span>
                <span className="wf-tile-sep">|</span>
                <span className="bin-location wf-inline-sku">{primaryLocation}</span>
              </div>
              <div className="wf-stock-tile-visual">
                <ProductThumbnail name={product.name} category={product.category} size="lg" />
              </div>
              <strong className="wf-stock-tile-name">{product.name}</strong>
              <div className="wf-stock-tile-meta">
                <span className="sku wf-inline-sku">{product.skuNumber}</span>
                <strong>{product.stock.toLocaleString('en-IN')} qty</strong>
              </div>
            </button>
          );
        })}

        {visibleProducts.length === 0 && (
          <div className="wf-empty-box" style={{ gridColumn: '1 / -1' }}>
            <Package size={19} />
            <div>
              <strong>No catalog items yet</strong>
              <p>Products added to this workspace will appear here with live bin stock.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function RecentOrdersTableCard({ orders = [], onViewAll }) {
  return (
    <section className="wf-card wf-dash-card">
      <div className="wf-card-head">
        <div>
          <h3>Orders</h3>
          <p>Latest outbound sales orders across your authorized scope</p>
        </div>
        {onViewAll && (
          <button type="button" className="wf-link-btn" onClick={onViewAll}>
            View All <ArrowRight size={14} />
          </button>
        )}
      </div>

      <div className="wf-compact-table-wrap">
        <table className="wf-compact-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer Name</th>
              <th>Items</th>
              <th>Units</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.slice(0, 5).map((order) => {
              const lines = order.lines || order.items || [];
              const unitCount = lines.reduce(
                (sum, row) => sum + Number(row.orderedQuantity ?? row.cont ?? 0),
                0
              );
              return (
                <tr key={order._id}>
                  <td>
                    <span className="wf-sku-pill order-reference">{order.reference || order._id}</span>
                  </td>
                  <td>
                    <strong>{order.customer?.name || 'Customer'}</strong>
                  </td>
                  <td>{String(lines.length).padStart(2, '0')}</td>
                  <td>{unitCount.toLocaleString('en-IN')}</td>
                  <td>
                    <StatusBadge status={order.status} />
                  </td>
                </tr>
              );
            })}
            {orders.length === 0 && (
              <tr>
                <td colSpan="5" className="data-empty">
                  No sales orders recorded in this scope yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function RoleDashboards({
  role,
  userName = '',
  activeCompany,
  activeCompanyId,
  warehouses = [],
  effectivePermissions = [],
  dashboardProducts = [],
  dashboardSummary = null,
  dashboardOperational = {},
  roleExtras = {},
  summaryYear,
  onYearChange,
  onOpenPage,
}) {
  const can = (perm) => effectivePermissions.includes(perm);
  const lowStockItems = dashboardProducts.filter(
    (p) => p.reorderLevel > 0 && p.stock <= p.reorderLevel
  );
  const outOfStockCount = dashboardProducts.filter((p) => p.stock === 0).length;
  const inStockCount = dashboardProducts.filter(
    (p) => p.stock > 0 && !(p.reorderLevel > 0 && p.stock <= p.reorderLevel)
  ).length;
  const lowOnlyCount = dashboardProducts.filter(
    (p) => p.stock > 0 && p.reorderLevel > 0 && p.stock <= p.reorderLevel
  ).length;

  const stockSegments = [
    { label: 'In Stock', value: inStockCount, color: '#10B981' },
    { label: 'Low Stock', value: lowOnlyCount, color: '#F59E0B' },
    { label: 'Out of Stock', value: outOfStockCount, color: '#EF4444' },
  ];

  // Category distribution computed strictly from real dashboardProducts
  const categoryMap = new Map();
  for (const prod of dashboardProducts) {
    const key = prod.category || 'Uncategorized';
    const curr = categoryMap.get(key) || { units: 0, skus: 0 };
    curr.units += Number(prod.stock || 0);
    curr.skus += 1;
    categoryMap.set(key, curr);
  }
  const categoryBars = [...categoryMap.entries()]
    .sort((a, b) => b[1].units - a[1].units)
    .slice(0, 6)
    .map(([label, info]) => ({
      label,
      value: info.units,
      displayValue: `${info.units.toLocaleString('en-IN')} units`,
      secondary: `${info.skus} SKU${info.skus === 1 ? '' : 's'}`,
    }));

  const movementBars = [
    {
      label: 'Received / Stock In',
      value: dashboardSummary?.stockIn?.quantity ?? 0,
      displayValue: `${Number(dashboardSummary?.stockIn?.quantity || 0).toLocaleString('en-IN')} units`,
      secondary: `${dashboardSummary?.stockIn?.count ?? 0} events`,
      color: 'linear-gradient(90deg, #10B981, #34D399)',
    },
    {
      label: 'Dispatched / Stock Out',
      value: dashboardSummary?.stockOut?.quantity ?? 0,
      displayValue: `${Number(dashboardSummary?.stockOut?.quantity || 0).toLocaleString('en-IN')} units`,
      secondary: `${dashboardSummary?.stockOut?.count ?? 0} events`,
      color: 'linear-gradient(90deg, #3B82F6, #6366F1)',
    },
    {
      label: 'Quarantined',
      value: dashboardSummary?.quarantined?.quantity ?? 0,
      displayValue: `${Number(dashboardSummary?.quarantined?.quantity || 0).toLocaleString('en-IN')} units`,
      secondary: `${dashboardSummary?.quarantined?.count ?? 0} events`,
      color: 'linear-gradient(90deg, #F59E0B, #FBBF24)',
    },
    {
      label: 'Adjustments',
      value: dashboardSummary?.adjustments?.quantity ?? 0,
      displayValue: `${Number(dashboardSummary?.adjustments?.quantity || 0).toLocaleString('en-IN')} units`,
      secondary: `${dashboardSummary?.adjustments?.count ?? 0} events`,
      color: 'linear-gradient(90deg, #8B5CF6, #EC4899)',
    },
  ];

  const locations = roleExtras.locations || [];
  const orders = roleExtras.orders || [];
  const purchaseOrders = roleExtras.purchaseOrders || [];
  const grns = roleExtras.grns || [];
  const suppliers = roleExtras.suppliers || [];
  const members = roleExtras.members || [];

  const orderStatusCounts = [
    { label: 'Draft / Submitted', value: orders.filter((o) => ['draft', 'submitted', 'create'].includes(o.status)).length, color: 'linear-gradient(90deg, #94A3B8, #64748B)' },
    { label: 'Reserved', value: orders.filter((o) => ['reserved', 'partially_reserved'].includes(o.status)).length, color: 'linear-gradient(90deg, #3B82F6, #60A5FA)' },
    { label: 'Picking / Picked', value: orders.filter((o) => ['picking', 'picked'].includes(o.status)).length, color: 'linear-gradient(90deg, #8B5CF6, #A78BFA)' },
    { label: 'Packed', value: orders.filter((o) => o.status === 'packed').length, color: 'linear-gradient(90deg, #EC4899, #F472B6)' },
    { label: 'Dispatched / Delivered', value: orders.filter((o) => ['dispatched', 'delivered'].includes(o.status)).length, color: 'linear-gradient(90deg, #10B981, #34D399)' },
  ];

  const locationStatusSegments = [
    { label: 'Available (Empty)', value: locations.filter((l) => l.status === 'empty').length, color: '#10B981' },
    { label: 'Occupied', value: locations.filter((l) => l.status === 'occupied').length, color: '#3B82F6' },
    { label: 'Upcoming', value: locations.filter((l) => l.status === 'upcoming').length, color: '#8B5CF6' },
    { label: 'Maintenance', value: locations.filter((l) => l.status === 'maintenance').length, color: '#EF4444' },
  ];

  const poPipeline = [
    { label: 'Draft', value: purchaseOrders.filter((p) => p.status === 'draft').length, color: 'linear-gradient(90deg, #94A3B8, #64748B)' },
    { label: 'Submitted', value: purchaseOrders.filter((p) => p.status === 'submitted').length, color: 'linear-gradient(90deg, #3B82F6, #6366F1)' },
    { label: 'Partially Received', value: purchaseOrders.filter((p) => p.status === 'partially_received').length, color: 'linear-gradient(90deg, #F59E0B, #FBBF24)' },
    { label: 'Received', value: purchaseOrders.filter((p) => p.status === 'received').length, color: 'linear-gradient(90deg, #10B981, #34D399)' },
  ];

  const openPoCount = purchaseOrders.filter((p) => ['draft', 'submitted', 'partially_received'].includes(p.status)).length;
  const completedOrders = orders.filter((o) =>
    ['dispatched', 'delivered'].includes(String(o.status || '').toLowerCase())
  );
  const totalOccupiedBins =
    dashboardSummary?.occupiedLocationCount ??
    locations.filter((loc) => loc.status === 'occupied').length;
  const totalConfiguredLocations = dashboardSummary?.locationCount ?? locations.length;
  const totalLocationCapacity = locations.reduce((sum, location) => sum + Number(location.maxSize || 0), 0);
  const occupiedLocationCapacity = locations.reduce((sum, location) => sum + Number(location.size || 0), 0);
  const capacityUsedPercent = totalLocationCapacity > 0
    ? Math.min(100, Math.round((occupiedLocationCapacity / totalLocationCapacity) * 100))
    : null;
  const capacityFallback = totalConfiguredLocations > 0
    ? `${fmtNum(totalOccupiedBins)} / ${fmtNum(totalConfiguredLocations)}`
    : '—';
  const capacityDetail = totalLocationCapacity > 0
    ? `${fmtNum(occupiedLocationCapacity)} of ${fmtNum(totalLocationCapacity)} configured units used`
    : `${fmtNum(totalOccupiedBins)} of ${fmtNum(totalConfiguredLocations)} locations occupied · capacity not configured`;
  const totalOnHand = dashboardSummary?.totalOnHandQuantity ?? dashboardProducts.reduce((sum, product) => sum + Number(product.onHand || 0), 0);
  const totalAvailable = dashboardSummary?.totalAvailableQuantity ?? dashboardProducts.reduce((sum, product) => sum + Number(product.stock || 0), 0);
  const actionableGrns = grns.filter((g) => (g.lines || []).some((l) => Number(l.putawayQuantity || 0) < Number(l.receivedQuantity || 0)));
  const actionableOrders = orders.filter((o) => ['submitted', 'partially_reserved', 'reserved', 'picking', 'picked', 'packed'].includes(o.status));
  const heroCards = (() => {
    if (role === 'inventory_manager') {
      return [
        {
          title: 'Available Stock',
          value: fmtNum(dashboardSummary?.totalAvailableQuantity ?? 0),
          accentLabel: `${dashboardProducts.length} SKUs`,
          subtext: `${fmtNum(dashboardSummary?.totalOnHandQuantity ?? 0)} total on-hand`,
          variant: 'violet',
          onClick: can('inventory.view') ? () => onOpenPage('Inventory') : undefined,
        },
        {
          title: 'Low & Out of Stock',
          value: fmtNum(lowStockItems.length),
          accentLabel: `${outOfStockCount} empty`,
          subtext: 'require replenishment',
          variant: 'pink',
          onClick: can('inventory.view') ? () => onOpenPage('Inventory') : undefined,
        },
      ];
    }
    if (role === 'procurement_manager') {
      return [
        {
          title: 'Purchase Orders',
          value: fmtNum(purchaseOrders.length),
          accentLabel: `${openPoCount} open`,
          subtext: `${suppliers.length} active vendors`,
          variant: 'violet',
          onClick: can('purchaseOrders.view') ? () => onOpenPage('Purchase Orders') : undefined,
        },
        {
          title: 'GRN Receipts',
          value: fmtNum(grns.length),
          accentLabel: `${actionableGrns.length} pending`,
          subtext: 'awaiting putaway or inspection',
          variant: 'pink',
          onClick: can('receiving.view') ? () => onOpenPage('Receiving') : undefined,
        },
      ];
    }
    return [
      {
        title: 'Total Orders',
        value: fmtNum(orders.length),
        accentLabel: `${dashboardOperational.openOrders ?? 0} active`,
        subtext: 'outbound fulfillment queue',
        variant: 'violet',
        onClick: can('orders.view') ? () => onOpenPage('Orders') : undefined,
      },
      {
        title: 'Orders Completed',
        value: fmtNum(completedOrders.length),
        accentLabel:
          orders.length > 0
            ? `${Math.round((completedOrders.length / orders.length) * 100)}%`
            : '0%',
        subtext: 'dispatched & delivered',
        variant: 'pink',
        onClick: can('orders.view') ? () => onOpenPage('Orders') : undefined,
      },
    ];
  })();

  return (
    <section className="dashboard-body wf-role-dashboard wf-control-dashboard">
      {role === 'company_admin' && activeCompanyId && (
        <CompanyOnboarding companyId={activeCompanyId} onOpenPage={onOpenPage} />
      )}

      {/* REFERENCE IMAGE 1 HERO ANALYTICS GRID: SEGMENTED PILL CHART + VIOLET/PINK CARDS + STORAGE CARD */}
      <div className="wf-hero-analytics-grid">
        <SegmentedPillChart
          title="Warehouse Movement & Throughput"
          months={dashboardSummary?.monthlyMovements}
          year={summaryYear}
          years={dashboardSummary?.availableYears || (summaryYear ? [summaryYear] : [])}
          onYearChange={onYearChange}
        />

        <div className="wf-hero-right-col">
          <div className="wf-hero-card-pair">
            {heroCards.map((card) => (
              <HeroMetricCard
                key={card.title}
                title={card.title}
                value={card.value}
                accentLabel={card.accentLabel}
                subtext={card.subtext}
                variant={card.variant}
                onClick={card.onClick}
              />
            ))}
          </div>

          <StorageAvailabilityCard
            title="Storage Availability"
            occupied={totalOccupiedBins}
            total={totalConfiguredLocations}
            onAction={can('locations.view') ? () => onOpenPage('Locations') : undefined}
          />
        </div>
      </div>

      <div className="wf-control-metric-grid" aria-label="Warehouse performance summary">
        <DashboardMetric icon={Boxes} label="Total inventory" value={totalOnHand} suffix=" units" detail="On-hand across recorded stock" onClick={can('inventory.view') ? () => onOpenPage('Inventory') : undefined} />
        <DashboardMetric icon={Package} label="Total products" value={dashboardSummary?.productCount ?? dashboardProducts.length} detail="Products in your workspace" onClick={can('products.view') ? () => onOpenPage('Products') : undefined} tone="blue" />
        <DashboardMetric icon={CheckCircle2} label="Available stock" value={totalAvailable} suffix=" units" detail="Ready to allocate" onClick={can('inventory.view') ? () => onOpenPage('Inventory') : undefined} tone="green" />
        <DashboardMetric icon={AlertTriangle} label="Low stock alerts" value={can('inventory.view') ? lowStockItems.length : null} detail="At or below reorder point" onClick={can('inventory.view') ? () => onOpenPage('Inventory') : undefined} tone={lowStockItems.length > 0 ? 'amber' : 'green'} />
        <DashboardMetric icon={ClipboardList} label="Pending orders" value={dashboardOperational.openOrders} detail="Not delivered or cancelled" onClick={can('orders.view') ? () => onOpenPage('Orders') : undefined} tone="blue" />
        <DashboardMetric icon={CheckCircle2} label="Completed orders" value={can('orders.view') ? completedOrders.length : null} detail="Dispatched or delivered" onClick={can('orders.view') ? () => onOpenPage('Orders') : undefined} tone="green" />
        <DashboardMetric icon={Warehouse} label="Warehouse capacity" value={capacityUsedPercent} fallback={capacityFallback} suffix={capacityUsedPercent == null ? '' : '%'} detail={capacityDetail} onClick={can('locations.view') ? () => onOpenPage('Locations') : undefined} tone="cyan" />
        <DashboardMetric icon={Truck} label="Total shipments" value={can('shipping.view') ? roleExtras.shipmentsCount : null} detail="Dispatched shipment records" onClick={can('shipping.view') ? () => onOpenPage('Orders') : undefined} tone="violet" />
      </div>

      {/* REFERENCE IMAGE 1 STOCK SPOTLIGHT + ORDERS / QUEUE ROW */}
      <div className="wf-ref-mid-grid">
        <StockSpotlightCard
          products={dashboardProducts}
          inStockCount={inStockCount}
          lowStockCount={lowOnlyCount}
          outOfStockCount={outOfStockCount}
          restockLabel={
            can('purchaseOrders.create')
              ? 'Restock Now'
              : can('receiving.view')
                ? 'Receive Stock'
                : 'Inspect Stock'
          }
          onRestock={
            can('purchaseOrders.view')
              ? () => onOpenPage('Purchase Orders')
              : can('receiving.view')
                ? () => onOpenPage('Receiving')
                : can('inventory.view')
                  ? () => onOpenPage('Inventory')
                  : undefined
          }
          onSelectProduct={() => onOpenPage(can('inventory.view') ? 'Inventory' : 'Products')}
        />

        {can('orders.view') ? (
          <RecentOrdersTableCard orders={orders} onViewAll={() => onOpenPage('Orders')} />
        ) : (
          <StockAlertsCard
            lowStockItems={lowStockItems}
            onNavigate={onOpenPage}
            canViewInventory={can('inventory.view')}
          />
        )}
      </div>

      {/* ROLE-SPECIFIC KPI GRID */}
      {role === 'company_admin' && (
        <>
          <div className="wf-kpi-grid">
            <KpiStatCard
              title="Warehouses"
              value={fmtNum(dashboardSummary?.warehouseCount)}
              subtitle={`${fmtNum(dashboardSummary?.locationCount)} storage locations`}
              icon={Warehouse}
              tone="blue"
              onClick={can('warehouses.view') ? () => onOpenPage('Warehouses') : undefined}
            />
            <KpiStatCard
              title="Available Stock Units"
              value={fmtNum(dashboardSummary?.totalAvailableQuantity)}
              subtitle={`${fmtNum(dashboardSummary?.totalOnHandQuantity)} total on-hand`}
              icon={Boxes}
              tone="emerald"
              onClick={can('inventory.view') ? () => onOpenPage('Inventory') : undefined}
            />
            <KpiStatCard
              title="Product Catalog"
              value={fmtNum(dashboardSummary?.productCount)}
              subtitle={`${members.length} active company members`}
              icon={Package}
              tone="violet"
              onClick={can('products.view') ? () => onOpenPage('Products') : undefined}
            />
            <KpiStatCard
              title="Low Stock Alerts"
              value={fmtNum(lowStockItems.length)}
              subtitle={`${outOfStockCount} out of stock`}
              icon={AlertTriangle}
              tone={lowStockItems.length > 0 ? 'amber' : 'pink'}
              onClick={can('inventory.view') ? () => onOpenPage('Inventory') : undefined}
            />
          </div>

          <div className="wf-dash-grid-3 wf-analytics-grid">
            <DonutBreakdownCard
              title="Catalog Stock Health"
              subtitle="SKUs by reorder status"
              segments={stockSegments}
              centerValue={dashboardProducts.length.toLocaleString('en-IN')}
              centerLabel="SKUs"
            />
            <HorizontalBarList
              title="Stock by Category"
              subtitle="Available units across product departments"
              items={categoryBars}
            />
            <HorizontalBarList
              title="Movement Activity"
              subtitle="Recorded warehouse ledger totals"
              items={movementBars}
              action={
                can('reports.view') && (
                  <button type="button" className="wf-link-btn" onClick={() => onOpenPage('Reports')}>
                    Details
                  </button>
                )
              }
            />
          </div>
        </>
      )}

      {role === 'warehouse_manager' && (
        <>
          <div className="wf-kpi-grid">
            <KpiStatCard
              title="Pallets Awaiting Putaway"
              value={fmtNum(dashboardOperational.pendingPutaway)}
              subtitle="Received pallets pending storage"
              icon={ClipboardPlus}
              tone="amber"
              onClick={can('receiving.view') ? () => onOpenPage('Receiving') : undefined}
            />
            <KpiStatCard
              title="Open Outbound Orders"
              value={fmtNum(dashboardOperational.openOrders)}
              subtitle="Not yet delivered or cancelled"
              icon={Truck}
              tone="violet"
              onClick={can('orders.view') ? () => onOpenPage('Orders') : undefined}
            />
            <KpiStatCard
              title="Available Units"
              value={fmtNum(dashboardSummary?.totalAvailableQuantity)}
              subtitle={`${fmtNum(dashboardSummary?.totalQuarantinedQuantity)} quarantined`}
              icon={Boxes}
              tone="emerald"
              onClick={can('inventory.view') ? () => onOpenPage('Inventory') : undefined}
            />
            <KpiStatCard
              title="Storage Locations"
              value={fmtNum(dashboardSummary?.locationCount ?? locations.length)}
              subtitle={`${locations.filter((l) => l.status === 'occupied').length} occupied bins`}
              icon={MapPin}
              tone="blue"
              onClick={can('locations.view') ? () => onOpenPage('Locations') : undefined}
            />
          </div>

          <div className="wf-dash-grid-2 wf-analytics-grid">
            <HorizontalBarList
              title="Outbound Order Pipeline"
              subtitle="Live order distribution by fulfillment stage"
              items={orderStatusCounts}
              emptyMessage="No outbound orders recorded yet."
              action={
                can('orders.view') && (
                  <button type="button" className="wf-link-btn" onClick={() => onOpenPage('Orders')}>
                    Manage orders
                  </button>
                )
              }
            />
            <DonutBreakdownCard
              title="Bin & Location Utilization"
              subtitle="Storage capacity status across assigned locations"
              segments={locationStatusSegments}
              centerValue={locations.length.toLocaleString('en-IN')}
              centerLabel="Locations"
              emptyMessage="No warehouse locations configured yet."
            />
          </div>
        </>
      )}

      {role === 'inventory_manager' && (
        <>
          <div className="wf-kpi-grid">
            <KpiStatCard
              title="Available Units"
              value={fmtNum(dashboardSummary?.totalAvailableQuantity)}
              subtitle={`${fmtNum(dashboardSummary?.totalOnHandQuantity)} total on-hand`}
              icon={Boxes}
              tone="emerald"
              onClick={() => onOpenPage('Inventory')}
            />
            <KpiStatCard
              title="Quarantined Units"
              value={fmtNum(dashboardSummary?.totalQuarantinedQuantity)}
              subtitle={`${fmtNum(dashboardSummary?.quality?.rejected)} rejected in GRNs`}
              icon={ShieldAlert}
              tone="pink"
              onClick={() => onOpenPage('Inventory')}
            />
            <KpiStatCard
              title="Low & Out of Stock"
              value={fmtNum(lowStockItems.length)}
              subtitle={`${outOfStockCount} out of stock SKUs`}
              icon={AlertTriangle}
              tone="amber"
              onClick={() => onOpenPage('Inventory')}
            />
            <KpiStatCard
              title="Products & Locations"
              value={fmtNum(dashboardSummary?.productCount)}
              subtitle={`${fmtNum(dashboardSummary?.locationCount)} active locations`}
              icon={Package}
              tone="blue"
              onClick={() => onOpenPage('Products')}
            />
          </div>

          <div className="wf-dash-grid-3 wf-analytics-grid">
            <DonutBreakdownCard
              title="Stock Health Overview"
              subtitle="SKU availability against reorder levels"
              segments={stockSegments}
              centerValue={dashboardProducts.length.toLocaleString('en-IN')}
              centerLabel="SKUs"
            />
            <HorizontalBarList
              title="Units by Category"
              subtitle="Available stock distribution by department"
              items={categoryBars}
            />
            <HorizontalBarList
              title="Ledger Movement Totals"
              subtitle="Stock in, out, quarantine, and adjustments"
              items={movementBars}
            />
          </div>
        </>
      )}

      {role === 'procurement_manager' && (
        <>
          <div className="wf-kpi-grid">
            <KpiStatCard
              title="Active Suppliers"
              value={fmtNum(dashboardOperational.supplierCount)}
              subtitle="Registered vendor accounts"
              icon={Users}
              tone="blue"
              onClick={can('suppliers.view') ? () => onOpenPage('Suppliers') : undefined}
            />
            <KpiStatCard
              title="Open Purchase Orders"
              value={fmtNum(openPoCount)}
              subtitle={`${purchaseOrders.length} total purchase orders`}
              icon={ClipboardList}
              tone="violet"
              onClick={can('purchaseOrders.view') ? () => onOpenPage('Purchase Orders') : undefined}
            />
            <KpiStatCard
              title="Pallets Awaiting Putaway"
              value={fmtNum(dashboardOperational.pendingPutaway)}
              subtitle={`${grns.length} GRN receipts logged`}
              icon={ClipboardPlus}
              tone="amber"
              onClick={can('receiving.view') ? () => onOpenPage('Receiving') : undefined}
            />
            <KpiStatCard
              title="Reorder Candidates"
              value={fmtNum(lowStockItems.length)}
              subtitle="SKUs at or below reorder threshold"
              icon={ShoppingBag}
              tone="pink"
              onClick={can('purchaseOrders.view') ? () => onOpenPage('Purchase Orders') : undefined}
            />
          </div>

          <div className="wf-dash-grid-2 wf-analytics-grid">
            <HorizontalBarList
              title="Purchase Order Pipeline"
              subtitle="Supplier orders grouped by receiving status"
              items={poPipeline}
              emptyMessage="No purchase orders have been created yet."
              action={
                can('purchaseOrders.view') && (
                  <button type="button" className="wf-link-btn" onClick={() => onOpenPage('Purchase Orders')}>
                    Open POs
                  </button>
                )
              }
            />
            <section className="wf-card wf-dash-card">
              <div className="wf-card-head">
                <div>
                  <h3>Recent Suppliers & Quality</h3>
                  <p>Vendor directory and GRN rejection summary</p>
                </div>
                {can('suppliers.view') && (
                  <button type="button" className="wf-link-btn" onClick={() => onOpenPage('Suppliers')}>
                    All suppliers
                  </button>
                )}
              </div>
              <div className="wf-quality-strip">
                <div>
                  <span>Rejected in GRNs</span>
                  <strong>{fmtNum(dashboardSummary?.quality?.rejected ?? 0)} units</strong>
                </div>
                <div>
                  <span>Damaged</span>
                  <strong>{fmtNum(dashboardSummary?.quality?.damaged ?? 0)} units</strong>
                </div>
                <div>
                  <span>Incorrect</span>
                  <strong>{fmtNum(dashboardSummary?.quality?.incorrect ?? 0)} units</strong>
                </div>
              </div>
              <div className="wf-mini-list">
                {suppliers.slice(0, 4).map((sup) => (
                  <div className="wf-mini-row" key={sup._id}>
                    <div>
                      <strong>{sup.name}</strong>
                      <small>{sup.contactName || sup.email || 'Supplier record'}</small>
                    </div>
                    <StatusBadge status={sup.active === false ? 'inactive' : 'active'} />
                  </div>
                ))}
                {suppliers.length === 0 && (
                  <div className="wf-empty-box">
                    <Users size={18} />
                    <div>
                      <strong>No suppliers configured yet</strong>
                      <p>Add suppliers before raising purchase orders.</p>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {role === 'warehouse_staff' && (
        <>
          <div className="wf-kpi-grid">
            <KpiStatCard
              title="Pallets Awaiting Putaway"
              value={fmtNum(dashboardOperational.pendingPutaway)}
              subtitle="Needs location assignment"
              icon={ClipboardPlus}
              tone="amber"
              onClick={can('receiving.view') ? () => onOpenPage('Receiving') : undefined}
            />
            <KpiStatCard
              title="Orders in Fulfillment"
              value={fmtNum(actionableOrders.length)}
              subtitle="Ready to pick, pack, or dispatch"
              icon={Truck}
              tone="violet"
              onClick={can('orders.view') ? () => onOpenPage('Orders') : undefined}
            />
            <KpiStatCard
              title="Assigned Warehouses"
              value={fmtNum(warehouses.length)}
              subtitle="Your active facility assignments"
              icon={Warehouse}
              tone="blue"
            />
            <KpiStatCard
              title="Available Units"
              value={fmtNum(dashboardSummary?.totalAvailableQuantity)}
              subtitle={`${fmtNum(dashboardSummary?.productCount)} catalog SKUs`}
              icon={Boxes}
              tone="emerald"
              onClick={can('inventory.view') ? () => onOpenPage('Inventory') : undefined}
            />
          </div>

          <div className="wf-dash-grid-2">
            <section className="wf-card wf-dash-card">
              <div className="wf-card-head">
                <div>
                  <h3>Inbound Putaway & Inspection Queue</h3>
                  <p>GRNs with quantities pending inspection or putaway</p>
                </div>
                {can('receiving.view') && (
                  <button type="button" className="wf-link-btn" onClick={() => onOpenPage('Receiving')}>
                    Open Receiving <ArrowRight size={14} />
                  </button>
                )}
              </div>
              <div className="wf-mini-list">
                {actionableGrns.slice(0, 5).map((grn) => (
                  <div className="wf-mini-row" key={grn._id}>
                    <div>
                      <strong className="transaction-id">{grn.reference}</strong>
                      <small>
                        <span className={grn.purchaseOrder?.reference ? 'order-reference wf-inline-sku' : undefined}>
                          {grn.purchaseOrder?.reference || 'Purchase order'}
                        </span>{' '}
                        · {grn.lines?.length || 0} lines
                      </small>
                    </div>
                    <StatusBadge status={grn.status} />
                  </div>
                ))}
                {actionableGrns.length === 0 && (
                  <div className="wf-empty-box">
                    <CheckCircle2 size={19} />
                    <div>
                      <strong>No pending GRNs</strong>
                      <p>All recorded receipts have completed putaway or none are queued.</p>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="wf-card wf-dash-card">
              <div className="wf-card-head">
                <div>
                  <h3>Outbound Picking & Dispatch Queue</h3>
                  <p>Active orders waiting for floor execution</p>
                </div>
                {can('orders.view') && (
                  <button type="button" className="wf-link-btn" onClick={() => onOpenPage('Orders')}>
                    Open Orders <ArrowRight size={14} />
                  </button>
                )}
              </div>
              <div className="wf-mini-list">
                {actionableOrders.slice(0, 5).map((order) => (
                  <div className="wf-mini-row" key={order._id}>
                    <div>
                      <strong className="order-reference">{order.reference || order._id}</strong>
                      <small>{order.customer?.name || 'Customer'} · {(order.lines || order.items || []).length} lines</small>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>
                ))}
                {actionableOrders.length === 0 && (
                  <div className="wf-empty-box">
                    <Truck size={19} />
                    <div>
                      <strong>No outbound orders queued</strong>
                      <p>Orders submitted or reserved for picking will appear here.</p>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {role === 'auditor' && (
        <>
          <div className="wf-audit-banner">
            <ShieldCheck size={19} />
            <div>
              <strong>Verified Read-Only Compliance Session</strong>
              <span>
                Showing authorized records for {activeCompany?.name || 'this company'}. Write actions are disabled for the Auditor role.
              </span>
            </div>
          </div>

          <div className="wf-kpi-grid">
            <KpiStatCard
              title="Available Stock Units"
              value={fmtNum(dashboardSummary?.totalAvailableQuantity)}
              subtitle={`${fmtNum(dashboardSummary?.totalOnHandQuantity)} on-hand units`}
              icon={Boxes}
              tone="emerald"
              onClick={() => onOpenPage('Inventory')}
            />
            <KpiStatCard
              title="Quarantined & Rejected"
              value={fmtNum(dashboardSummary?.totalQuarantinedQuantity)}
              subtitle={`${fmtNum(dashboardSummary?.quality?.rejected ?? 0)} rejected units in GRNs`}
              icon={ShieldAlert}
              tone="red"
            />
            <KpiStatCard
              title="Open Outbound Orders"
              value={fmtNum(dashboardOperational.openOrders)}
              subtitle="Orders not delivered or cancelled"
              icon={FileCheck2}
              tone="violet"
              onClick={() => onOpenPage('Orders')}
            />
            <KpiStatCard
              title="Low Stock Exceptions"
              value={fmtNum(lowStockItems.length)}
              subtitle={`${fmtNum(dashboardSummary?.productCount)} total SKUs audited`}
              icon={AlertTriangle}
              tone="amber"
            />
          </div>

          <div className="wf-dash-grid-2 wf-analytics-grid">
            <HorizontalBarList
              title="Audited Movement Totals"
              subtitle="All recorded stock-in, dispatch, quarantine, and adjustment volumes"
              items={movementBars}
            />
            <DonutBreakdownCard
              title="Inventory Compliance Health"
              subtitle="Catalog stock distribution across threshold tiers"
              segments={stockSegments}
              centerValue={dashboardProducts.length.toLocaleString('en-IN')}
              centerLabel="SKUs"
            />
          </div>
        </>
      )}

      {/* SHARED OPERATIONAL SNAPSHOT + ALERTS + ACTIVITY */}
      {can('orders.view') || (role === 'warehouse_staff' && warehouses.length > 0) ? (
        <div className="wf-dash-main-grid">
          <ProductSnapshotTable
            products={dashboardProducts}
            canViewProducts={can('products.view')}
            onNavigate={onOpenPage}
          />
          <div className="wf-dash-side-stack">
            {can('orders.view') && (
              <StockAlertsCard
                lowStockItems={lowStockItems}
                onNavigate={onOpenPage}
                canViewInventory={can('inventory.view')}
              />
            )}
            {role === 'warehouse_staff' && warehouses.length > 0 && (
              <section className="wf-card wf-dash-card">
                <div className="wf-card-head">
                  <div>
                    <h3>Assigned Warehouses</h3>
                    <p>Active facilities in your scope</p>
                  </div>
                  <span className="wf-head-icon wf-tone-blue">
                    <Warehouse size={17} />
                  </span>
                </div>
                <div className="wf-mini-list">
                  {warehouses.map((wh) => (
                    <div className="wf-mini-row" key={wh._id}>
                      <div>
                        <strong>{wh.name}</strong>
                        <small>
                          <span className="warehouse-id wf-inline-sku">{wh.code}</span>
                          {wh.address ? ` · ${wh.address}` : ''}
                        </small>
                      </div>
                      <StatusBadge status={wh.active === false ? 'inactive' : 'active'} />
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      ) : (
        <ProductSnapshotTable
          products={dashboardProducts}
          canViewProducts={can('products.view')}
          onNavigate={onOpenPage}
        />
      )}

      <RecentActivityCard movements={dashboardSummary?.recentMovements || []} />

      <footer className="wf-footer">
        © 2026 WareFlow · Enterprise Warehouse Management System
      </footer>
    </section>
  );
}
