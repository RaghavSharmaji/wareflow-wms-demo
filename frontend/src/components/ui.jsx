import { useEffect, useId, useRef, useState } from 'react';
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  Box,
  Cpu,
  MoreVertical,
  Package,
  Shirt,
  Wrench,
} from 'lucide-react';
import './ui.css';

const CATEGORY_THEMES = {
  electronics: { bg: '#EFF6FF', border: '#DBEAFE', color: '#2563EB', icon: Cpu },
  accessories: { bg: '#F3EFFF', border: '#E4DCFF', color: '#7C3AED', icon: Wrench },
  furniture: { bg: '#FFFBEB', border: '#FEF3C7', color: '#D97706', icon: Armchair },
  clothing: { bg: '#FDF2F8', border: '#FCE7F3', color: '#DB2777', icon: Shirt },
  other: { bg: '#ECFDF5', border: '#D1FAE5', color: '#059669', icon: Box },
};

const FALLBACK_THEMES = [
  { bg: '#EFF6FF', border: '#DBEAFE', color: '#2563EB', icon: Package },
  { bg: '#F3EFFF', border: '#E4DCFF', color: '#7C3AED', icon: Box },
  { bg: '#FDF2F8', border: '#FCE7F3', color: '#DB2777', icon: Package },
  { bg: '#ECFDF5', border: '#D1FAE5', color: '#059669', icon: Box },
];

function hashIndex(str, mod) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash % mod;
}

export function ProductThumbnail({ name = '', category = '', size = 'md' }) {
  const key = String(category || '').trim().toLowerCase();
  const theme =
    CATEGORY_THEMES[key] ||
    FALLBACK_THEMES[hashIndex(String(name || category || 'item'), FALLBACK_THEMES.length)];
  const Icon = theme.icon;
  const iconSize = size === 'sm' ? 15 : size === 'lg' ? 20 : 17;

  return (
    <span
      className={`wf-thumb wf-thumb-${size}`}
      style={{ background: theme.bg, borderColor: theme.border, color: theme.color }}
      aria-hidden="true"
    >
      <Icon size={iconSize} strokeWidth={2} />
    </span>
  );
}

const STATUS_TONE_MAP = {
  'in-stock': 'success',
  active: 'success',
  available: 'success',
  completed: 'success',
  delivered: 'success',
  dispatched: 'success',
  verified: 'success',
  received: 'success',
  'low-stock': 'warning',
  pending: 'warning',
  'under-review': 'warning',
  partially_received: 'warning',
  'partially-received': 'warning',
  partially_reserved: 'warning',
  'partially-reserved': 'warning',
  quarantined: 'warning',
  upcoming: 'warning',
  'out-of-stock': 'danger',
  rejected: 'danger',
  cancelled: 'danger',
  deleted: 'danger',
  suspended: 'danger',
  deactivated: 'danger',
  maintenance: 'danger',
  occupied: 'blue',
  reserved: 'blue',
  shipped: 'blue',
  submitted: 'blue',
  picking: 'violet',
  picked: 'violet',
  packed: 'pink',
  processing: 'violet',
  draft: 'neutral',
  inactive: 'neutral',
  create: 'neutral',
  unavailable: 'neutral',
};

function formatStatusText(status) {
  return String(status || 'Unknown')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function StatusBadge({ status, label }) {
  const raw = String(status || 'unknown').trim().toLowerCase();
  const normalized = raw.replaceAll(' ', '-');
  const tone = STATUS_TONE_MAP[normalized] || STATUS_TONE_MAP[raw] || 'neutral';
  return (
    <span className={`wf-badge wf-badge-${tone}`}>
      <span className="wf-badge-dot" aria-hidden="true" />
      {label || formatStatusText(status)}
    </span>
  );
}

export function KpiStatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'blue',
  badge,
  onClick,
  loading = false,
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`wf-kpi-card wf-kpi-${tone} ${onClick ? 'wf-kpi-clickable' : ''}`}
      onClick={onClick}
    >
      <div className="wf-kpi-head">
        <span className="wf-kpi-title">{title}</span>
        {Icon && (
          <span className={`wf-kpi-icon wf-tone-${tone}`} aria-hidden="true">
            <Icon size={19} strokeWidth={2} />
          </span>
        )}
      </div>
      <div className="wf-kpi-value">{loading ? '…' : value}</div>
      {(subtitle || badge) && (
        <div className="wf-kpi-foot">
          {badge && <span className={`wf-kpi-pill wf-tone-${tone}`}>{badge}</span>}
          {subtitle && <span className="wf-kpi-sub">{subtitle}</span>}
        </div>
      )}
    </Tag>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <header className="wf-page-header">
      <div className="wf-page-header-copy">
        {eyebrow && <p className="wf-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {subtitle && <p className="wf-page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="wf-page-actions">{actions}</div>}
    </header>
  );
}

export function DonutBreakdownCard({
  title,
  subtitle,
  segments = [],
  centerLabel,
  centerValue,
  emptyMessage = 'No data available yet.',
}) {
  const total = segments.reduce((sum, seg) => sum + Math.max(0, Number(seg.value || 0)), 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const normalized = segments.reduce((acc, seg) => {
    const val = Math.max(0, Number(seg.value || 0));
    const pct = total > 0 ? val / total : 0;
    const prevOffset = acc.length ? acc[acc.length - 1].nextOffset : 0;
    const length = pct * circumference;
    acc.push({ ...seg, val, pct, dashArray: `${length} ${circumference}`, dashOffset: -prevOffset, nextOffset: prevOffset + length });
    return acc;
  }, []);

  return (
    <section className="wf-card wf-chart-card">
      <div className="wf-card-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>

      {total === 0 ? (
        <div className="wf-chart-empty">{emptyMessage}</div>
      ) : (
        <div className="wf-donut-wrap">
          <div className="wf-donut-svg-box">
            <svg viewBox="0 0 112 112" className="wf-donut-svg" role="img" aria-label={title}>
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="#EEF2F8"
                strokeWidth="12"
              />
              {normalized.map((seg) =>
                seg.val > 0 ? (
                  <circle
                    key={seg.label}
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="12"
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    strokeLinecap="butt"
                    transform="rotate(-90 56 56)"
                  >
                    <title>{`${seg.label}: ${seg.val.toLocaleString('en-IN')} (${Math.round(seg.pct * 100)}%)`}</title>
                  </circle>
                ) : null
              )}
            </svg>
            <div className="wf-donut-center">
              <strong>{centerValue ?? total.toLocaleString('en-IN')}</strong>
              <span>{centerLabel || 'Total'}</span>
            </div>
          </div>

          <div className="wf-donut-legend">
            {normalized.map((seg) => (
              <div className="wf-donut-row" key={seg.label}>
                <div className="wf-donut-row-label">
                  <span className="wf-legend-dot" style={{ background: seg.color }} />
                  <span>{seg.label}</span>
                </div>
                <div className="wf-donut-row-val">
                  <strong>{seg.val.toLocaleString('en-IN')}</strong>
                  <small>{Math.round(seg.pct * 100)}%</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function HorizontalBarList({
  title,
  subtitle,
  items = [],
  emptyMessage = 'No records available yet.',
  action,
}) {
  const maxVal = Math.max(1, ...items.map((item) => Number(item.value || 0)));

  return (
    <section className="wf-card wf-chart-card">
      <div className="wf-card-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>

      {!items.length ? (
        <div className="wf-chart-empty">{emptyMessage}</div>
      ) : (
        <div className="wf-bar-list">
          {items.map((item, idx) => {
            const val = Number(item.value || 0);
            const width = val > 0 ? Math.max(4, Math.round((val / maxVal) * 100)) : 0;
            const gradient =
              item.color ||
              (idx % 4 === 0
                ? 'linear-gradient(90deg, #3B82F6, #6366F1)'
                : idx % 4 === 1
                  ? 'linear-gradient(90deg, #8B5CF6, #EC4899)'
                  : idx % 4 === 2
                    ? 'linear-gradient(90deg, #10B981, #3B82F6)'
                    : 'linear-gradient(90deg, #F59E0B, #EC4899)');
            return (
              <div className="wf-bar-item" key={item.label}>
                <div className="wf-bar-meta">
                  <span className="wf-bar-label">{item.label}</span>
                  <span className="wf-bar-value">
                    <strong>{item.displayValue ?? val.toLocaleString('en-IN')}</strong>
                    {item.secondary && <small> · {item.secondary}</small>}
                  </span>
                </div>
                <div className="wf-bar-track">
                  <span className="wf-bar-fill" style={{ width: `${width}%`, background: gradient }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function TrendAreaChart({
  title,
  subtitle = 'Monthly totals from stored records',
  values = [],
  accent = '#3B82F6',
}) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const [hoverIdx, setHoverIdx] = useState(null);

  const rows = (values || []).filter((item) => Number.isFinite(Number(item.count)));
  const max = Math.max(1, ...rows.map((item) => Number(item.count)));
  const total = rows.reduce((sum, item) => sum + Number(item.count), 0);

  const width = 500;
  const height = 160;
  const padX = 24;
  const padTop = 18;
  const padBottom = 24;
  const plotHeight = height - padTop - padBottom;

  const coords = rows.map((item, idx) => {
    const x = rows.length === 1 ? width / 2 : padX + (idx * (width - padX * 2)) / (rows.length - 1);
    const y = padTop + plotHeight - (Number(item.count) / max) * plotHeight;
    return { x, y, label: item._id, count: Number(item.count) };
  });

  const linePoints = coords.map((pt) => `${pt.x},${pt.y}`).join(' ');
  const areaPath = coords.length
    ? `M ${coords[0].x},${height - padBottom} L ${coords.map((pt) => `${pt.x},${pt.y}`).join(' L ')} L ${coords[coords.length - 1].x},${height - padBottom} Z`
    : '';

  const activePoint = hoverIdx != null && coords[hoverIdx] ? coords[hoverIdx] : null;

  return (
    <section className="wf-card wf-chart-card">
      <div className="wf-card-head">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        {rows.length > 0 && (
          <div className="wf-trend-summary">
            <strong>{activePoint ? activePoint.count.toLocaleString('en-IN') : total.toLocaleString('en-IN')}</strong>
            <span>{activePoint ? activePoint.label : 'Period total'}</span>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="wf-chart-empty">No records in this period yet.</div>
      ) : (
        <>
          <svg
            className="wf-area-svg"
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={title}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id={`grad-${safeId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accent} stopOpacity="0.24" />
                <stop offset="100%" stopColor={accent} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padTop + plotHeight * (1 - ratio);
              return (
                <line
                  key={ratio}
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="#EDF0F6"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
              );
            })}

            {coords.length > 1 && <path d={areaPath} fill={`url(#grad-${safeId})`} />}
            {coords.length > 1 && (
              <polyline
                points={linePoints}
                fill="none"
                stroke={accent}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {activePoint && (
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={height - padBottom}
                stroke={accent}
                strokeOpacity="0.3"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            )}

            {coords.map((pt, idx) => (
              <g key={pt.label} onMouseEnter={() => setHoverIdx(idx)}>
                <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" style={{ cursor: 'pointer' }} />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoverIdx === idx ? 5.5 : 3.8}
                  fill={hoverIdx === idx ? accent : '#FFFFFF'}
                  stroke={accent}
                  strokeWidth="2.5"
                >
                  <title>{`${pt.label}: ${pt.count}`}</title>
                </circle>
              </g>
            ))}
          </svg>
          <div className="wf-trend-axis">
            <span>{rows[0]._id}</span>
            {rows.length > 2 && <span>{rows[Math.floor(rows.length / 2)]._id}</span>}
            <span>{rows[rows.length - 1]._id}</span>
          </div>
        </>
      )}
    </section>
  );
}

export function HeroMetricCard({
  title,
  value,
  subtext,
  accentLabel,
  variant = 'violet',
  onClick,
  loading = false,
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`wf-hero-kpi wf-hero-${variant} ${onClick ? 'wf-kpi-clickable' : ''}`}
      onClick={onClick}
    >
      <span className="wf-hero-shape-top" aria-hidden="true" />
      <span className="wf-hero-shape-bottom" aria-hidden="true" />
      <div className="wf-hero-kpi-top">
        <span className="wf-hero-pill">{title}</span>
        <span className="wf-hero-sparkle" aria-hidden="true">
          ✦
        </span>
      </div>
      <div className="wf-hero-kpi-value">{loading ? '…' : value}</div>
      {(accentLabel || subtext) && (
        <div className="wf-hero-kpi-foot">
          {accentLabel && <span className="wf-hero-accent">{accentLabel}</span>}
          {subtext && <span className="wf-hero-sub">{subtext}</span>}
        </div>
      )}
    </Tag>
  );
}

export function StorageAvailabilityCard({
  title = 'Storage Availability',
  occupied = 0,
  total = 0,
  actionLabel = 'Check Space Availability',
  onAction,
}) {
  const safeTotal = Math.max(0, Number(total || 0));
  const safeOccupied = Math.min(safeTotal, Math.max(0, Number(occupied || 0)));
  const available = Math.max(0, safeTotal - safeOccupied);
  const availablePct = safeTotal > 0 ? Math.round((available / safeTotal) * 100) : 0;
  const filledTicks = safeTotal > 0 ? Math.round((availablePct / 100) * 28) : 0;

  return (
    <section className="wf-storage-card">
      <div className="wf-storage-head">
        <div>
          <h3>{title}</h3>
          <p className="wf-storage-caption">
            {safeTotal > 0
              ? `${available.toLocaleString('en-IN')} open of ${safeTotal.toLocaleString('en-IN')} locations (${safeOccupied.toLocaleString('en-IN')} occupied)`
              : 'Configure warehouse zones and storage bins'}
          </p>
        </div>
        {onAction && (
          <button type="button" className="wf-storage-cta" onClick={onAction}>
            {actionLabel}
          </button>
        )}
      </div>

      <div className="wf-storage-bar-shell" role="meter" aria-valuenow={availablePct} aria-valuemin={0} aria-valuemax={100} aria-label={title}>
        <div className="wf-storage-ticks" aria-hidden="true">
          {Array.from({ length: 28 }).map((_, idx) => (
            <span
              key={idx}
              className={`wf-storage-tick ${idx < filledTicks ? 'filled' : ''}`}
            />
          ))}
        </div>
        <strong className="wf-storage-pct">{safeTotal > 0 ? `${availablePct}%` : '—'}</strong>
      </div>
    </section>
  );
}

export function SegmentedPillChart({
  title = 'Warehouse Movement & Throughput',
  months = [],
  year,
  years = [],
  onYearChange,
  valueSuffix = 'units',
  emptyMessage = 'No movement activity recorded for this year yet.',
}) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const normalized = months.length
    ? months
    : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(
        (label, index) => ({ month: index + 1, label, totalQuantity: 0, eventCount: 0 })
      );

  const maxValue = Math.max(0, ...normalized.map((item) => Number(item.totalQuantity || 0)));
  const peakIndex = maxValue > 0
    ? normalized.reduce(
        (bestIdx, item, idx, arr) =>
          Number(item.totalQuantity || 0) > Number(arr[bestIdx].totalQuantity || 0) ? idx : bestIdx,
        0
      )
    : -1;
  const activeIndex = hoverIndex != null ? hoverIndex : peakIndex;

  // Build smooth polyline points aligned to each of the 12 month centers (in 0..1000 SVG space)
  const curveCoords = normalized.map((item, idx) => {
    const x = ((idx + 0.5) / normalized.length) * 1000;
    const ratio = maxValue > 0 ? Number(item.totalQuantity || 0) / maxValue : 0;
    const y = 138 - ratio * 104;
    return { x, y };
  });
  const curvePath = curveCoords.reduce((acc, pt, idx, arr) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[idx - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  return (
    <section className="wf-card wf-pill-chart-card">
      <div className="wf-pill-chart-head">
        <div>
          <h3>{title}</h3>
          <p>
            {maxValue > 0
              ? `Monthly inbound, putaway, and outbound movement volume${year ? ` (${year})` : ''}`
              : emptyMessage}
          </p>
        </div>

        {years.length > 0 && onYearChange && (
          <select
            className="wf-year-select"
            aria-label="Filter year"
            value={year}
            onChange={(event) => onYearChange(Number(event.target.value))}
          >
            {years.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="wf-pill-chart-body" onMouseLeave={() => setHoverIndex(null)}>
        {maxValue > 0 && (
          <svg
            className="wf-pill-curve-svg"
            viewBox="0 0 1000 150"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d={curvePath} fill="none" stroke="#CBD5E1" strokeWidth="1.6" />
            {activeIndex >= 0 && curveCoords[activeIndex] && (
              <circle
                cx={curveCoords[activeIndex].x}
                cy={curveCoords[activeIndex].y}
                r="4"
                fill="#121521"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            )}
          </svg>
        )}

        <div className="wf-pill-columns">
          {normalized.map((item, idx) => {
            const val = Number(item.totalQuantity || 0);
            const isHighlighted = idx === activeIndex && val > 0;
            const filledPills =
              maxValue > 0 && val > 0 ? Math.max(1, Math.round((val / maxValue) * 10)) : 0;
            return (
              <button
                type="button"
                key={item.label}
                className={`wf-pill-col ${isHighlighted ? 'highlighted' : ''}`}
                onMouseEnter={() => setHoverIndex(idx)}
                onFocus={() => setHoverIndex(idx)}
                aria-label={`${item.label}: ${val.toLocaleString('en-IN')} ${valueSuffix}`}
              >
                {isHighlighted && (
                  <span className="wf-pill-tooltip">
                    {val.toLocaleString('en-IN')} {valueSuffix}
                  </span>
                )}
                <div className="wf-pill-stack" aria-hidden="true">
                  {Array.from({ length: 10 }).map((_, pillIdx) => {
                    const rankFromBottom = 10 - pillIdx;
                    const active = rankFromBottom <= filledPills;
                    return (
                      <span
                        key={pillIdx}
                        className={`wf-pill-segment ${active ? 'active' : ''}`}
                      />
                    );
                  })}
                </div>
                <span className="wf-pill-month">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function ActionMenu({ items = [], ariaLabel = 'Row actions' }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const visibleItems = items.filter(Boolean);
  if (!visibleItems.length) return null;

  return (
    <div className="wf-action-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className="wf-kebab-btn"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((current) => !current);
        }}
      >
        <MoreVertical size={16} />
      </button>

      {open && (
        <div className="wf-action-dropdown" role="menu">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.label}
                role="menuitem"
                disabled={item.disabled}
                className={item.danger ? 'danger' : ''}
                onClick={(event) => {
                  event.stopPropagation();
                  setOpen(false);
                  item.onClick?.();
                }}
              >
                <span className="wf-action-dropdown-left">
                  {Icon && <Icon size={15} />}
                  <span>{item.label}</span>
                </span>
                {item.shortcut && <kbd className="wf-kbd-hint">{item.shortcut}</kbd>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TablePagination({
  page = 1,
  pageSize = 10,
  totalItems = 0,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'items',
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const pageNumbers = [];
  for (let p = 1; p <= totalPages; p += 1) {
    if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
      pageNumbers.push(p);
    } else if (pageNumbers[pageNumbers.length - 1] !== '...') {
      pageNumbers.push('...');
    }
  }

  return (
    <div className="wf-pagination-bar">
      <span className="wf-pagination-info">
        Showing {start}–{end} of {totalItems.toLocaleString('en-IN')} {itemLabel}
      </span>

      <div className="wf-pagination-pages">
        {pageNumbers.map((num, idx) =>
          num === '...' ? (
            <span key={`ellipsis-${idx}`} className="wf-pagination-ellipsis">
              …
            </span>
          ) : (
            <button
              type="button"
              key={num}
              className={`wf-page-num ${num === safePage ? 'active' : ''}`}
              onClick={() => onPageChange?.(num)}
            >
              {num}
            </button>
          )
        )}
        <button
          type="button"
          className="wf-page-arrow"
          aria-label="Previous page"
          disabled={safePage <= 1}
          onClick={() => onPageChange?.(safePage - 1)}
        >
          <ArrowLeft size={14} />
        </button>
        <button
          type="button"
          className="wf-page-arrow"
          aria-label="Next page"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange?.(safePage + 1)}
        >
          <ArrowRight size={14} />
        </button>
      </div>

      {onPageSizeChange && (
        <label className="wf-rows-per-page">
          <span>Rows per page</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {[10, 25, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
