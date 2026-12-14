import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import SettingsPage from "./pages/Settings";
import OtherPages from "./pages/OtherPages";
import Orders from "./pages/Orders";
import Inventory from "./pages/Inventory";
import Products from "./pages/Products";
import AuthPage from "./pages/AuthPage";
import PasswordChange from "./pages/PasswordChange";
import Team from "./pages/Team";
import Receiving from "./pages/Receiving";
import PurchaseOrders from "./pages/PurchaseOrders";
import RoleDashboards from "./pages/RoleDashboards";
import api from "./api";
import CompanyRegistration from "./pages/CompanyRegistration";
import RegistrationStatus from "./pages/RegistrationStatus";
import LegalDraft from "./pages/LegalDraft";
import AccountActionPage from "./pages/AccountActionPage";
import BillingPlans from "./pages/BillingPlans";
import { ProductThumbnail, StatusBadge } from "./components/ui";
import { BrandLogo } from "./components/BrandLogo";
import WarehouseLoader from "./components/WarehouseLoader";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const SuperAdminDashboard = lazy(() => import("./pages/SuperAdminDashboard"));

import {
  LayoutDashboard,
  Package,
  Boxes,
  Truck,
  Warehouse,
  MapPin,
  Tags,
  Users,
  BarChart3,
  Settings,
  Bell,
  Search,
  Menu,
  ClipboardPlus,
  ClipboardList,
  Building2,
  ChevronDown,
  ChevronRight,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  AlertTriangle,
} from "lucide-react";

import "./App.css";

const navGroups = [
  {
    label: "CORE",
    items: [{ name: "Dashboard", icon: LayoutDashboard, permission: "dashboard.view" }],
  },
  {
    label: "OPERATIONS",
    items: [
      { name: "Inventory", icon: Boxes, permission: "inventory.view" },
      { name: "Orders", icon: Truck, permission: "orders.view" },
      { name: "Customers", icon: Users, permission: "customers.view" },
      { name: "Purchase Orders", icon: ClipboardList, permission: "purchaseOrders.view" },
      { name: "Receiving", icon: ClipboardPlus, permission: "receiving.view" },
    ],
  },
  {
    label: "CATALOG & SUPPLY",
    items: [
      { name: "Products", icon: Package, permission: "products.view" },
      { name: "Categories", icon: Tags, permission: "categories.view" },
      { name: "Suppliers", icon: Users, permission: "suppliers.view" },
    ],
  },
  {
    label: "FACILITIES & TEAM",
    items: [
      { name: "Warehouses", icon: Warehouse, permission: "warehouses.view" },
      { name: "Locations", icon: MapPin, permission: "locations.view" },
      { name: "Team", icon: Users, permission: "users.manage" },
    ],
  },
  {
    label: "ANALYTICS",
    items: [{ name: "Reports", icon: BarChart3, permission: "reports.view" }],
  },
];

const isSuperAdmin = (role) => role === "super_admin" || role === "superadmin";

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [browserPath, setBrowserPath] = useState(window.location.pathname);
  const [globalSearch, setGlobalSearch] = useState("");
  const [inventorySearchTerm, setInventorySearchTerm] = useState("");
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [dashboardProducts, setDashboardProducts] = useState([]);
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [dashboardOperational, setDashboardOperational] = useState({
    pendingPutaway: null,
    openOrders: null,
    supplierCount: null,
  });
  const [roleExtras, setRoleExtras] = useState({
    locations: [],
    orders: [],
    purchaseOrders: [],
    grns: [],
    suppliers: [],
    members: [],
    shipmentsCount: null,
  });
  const [companies, setCompanies] = useState([]);
  const [activeCompanyId, setActiveCompanyId] = useState(
    localStorage.getItem("wms.activeCompanyId") || ""
  );
  const [warehouses, setWarehouses] = useState([]);
  const [activeWarehouseId, setActiveWarehouseId] = useState(
    localStorage.getItem("wms.activeWarehouseId") || ""
  );
  const [companyContextReady, setCompanyContextReady] = useState(false);
  const [companyContextError, setCompanyContextError] = useState("");
  const [companyContextAttempt, setCompanyContextAttempt] = useState(0);
  const [showCreateCompany, setShowCreateCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [creatingCompany, setCreatingCompany] = useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem("wms.sidebarCollapsed") === "true"
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [summaryYear, setSummaryYear] = useState(() => new Date().getUTCFullYear());
  const searchInputRef = useRef(null);

  const activeCompany = companies.find((company) => company.id === activeCompanyId);
  const activeWarehouse = warehouses.find((wh) => String(wh._id) === activeWarehouseId);
  const effectivePermissions = useMemo(
    () => activeCompany?.permissions || [],
    [activeCompany]
  );
  const visibleGroups = useMemo(
    () =>
      navGroups
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => effectivePermissions.includes(item.permission)),
        }))
        .filter((group) => group.items.length > 0),
    [effectivePermissions]
  );
  const visibleMenuItems = useMemo(
    () => visibleGroups.flatMap((group) => group.items),
    [visibleGroups]
  );

  useEffect(() => {
    const onPopState = () => setBrowserPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navigatePath = (path) => {
    window.history.pushState({}, "", path);
    setBrowserPath(path);
  };

  useEffect(() => {
    if (
      activePage !== "Dashboard" &&
      activePage !== "Settings" &&
      !visibleMenuItems.some((item) => item.name === activePage)
    ) {
      setActivePage("Dashboard");
    }
    if (activePage === "Settings" && !effectivePermissions.includes("company.settings.view")) {
      setActivePage("Dashboard");
    }
  }, [activePage, visibleMenuItems, effectivePermissions]);

  useEffect(() => {
    const token = localStorage.getItem("wms.auth.token");
    if (!token) {
      setAuthReady(true);
      return;
    }
    api
      .get("/auth/user")
      .then(({ data }) => setSession({ token, user: data.user }))
      .catch(() => {
        localStorage.removeItem("wms.auth.token");
        localStorage.removeItem("wms.auth.user");
      })
      .finally(() => setAuthReady(true));
  }, []);

  useEffect(() => {
    if (!session || isSuperAdmin(session.user.role)) {
      setCompanies([]);
      setCompanyContextReady(true);
      return;
    }
    let cancelled = false;
    setCompanyContextReady(false);
    setCompanyContextError("");
    api
      .get("/companies/mine")
      .then(async ({ data }) => {
        if (cancelled) return;
        const rows = data.data || [];
        const activeRows = rows.filter((company) => company.status === "active");
        if (activeRows.length === 0 && rows.some((company) => company.registration?.reference)) {
          localStorage.removeItem("wms.activeCompanyId");
          localStorage.removeItem("wms.activeWarehouseId");
          setActiveCompanyId("");
          setActiveWarehouseId("");
          setCompanies([]);
          window.history.replaceState({}, "", "/registration/status");
          setBrowserPath("/registration/status");
          return;
        }
        if (activeRows.length === 0 && rows.length > 0) {
          setCompanies(rows);
          setCompanyContextError(
            rows[0].status === "pending"
              ? "Your company is awaiting activation by a platform administrator."
              : "Your company is suspended or unavailable."
          );
          setCompanyContextReady(true);
          return;
        }
        setCompanies(activeRows);
        const stored = localStorage.getItem("wms.activeCompanyId");
        const selected = activeRows.find((company) => company.id === stored);
        if (selected) {
          await api.post(`/companies/${selected.id}/select`);
          if (cancelled) return;
          setActiveCompanyId(selected.id);
        } else if (activeRows.length === 1) {
          localStorage.removeItem("wms.activeWarehouseId");
          setActiveWarehouseId("");
          await api.post(`/companies/${activeRows[0].id}/select`);
          if (cancelled) return;
          localStorage.setItem("wms.activeCompanyId", activeRows[0].id);
          setActiveCompanyId(activeRows[0].id);
        } else {
          localStorage.removeItem("wms.activeCompanyId");
          localStorage.removeItem("wms.activeWarehouseId");
          setActiveCompanyId("");
          setActiveWarehouseId("");
        }
      })
      .catch((error) => {
        if (!cancelled) {
          localStorage.removeItem("wms.activeCompanyId");
          localStorage.removeItem("wms.activeWarehouseId");
          setActiveCompanyId("");
          setActiveWarehouseId("");
          setCompanyContextError(
            error?.response?.data?.message ||
              (error?.code === "ERR_NETWORK"
                ? "Could not reach the WMS API. Check that the backend is running and your connection is available."
                : "Could not verify your company access. Review the error and reload.")
          );
        }
      })
      .finally(() => {
        if (!cancelled) setCompanyContextReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [session, companyContextAttempt]);

  useEffect(() => {
    if (!activeCompanyId || isSuperAdmin(session?.user.role)) {
      setWarehouses([]);
      return;
    }
    let cancelled = false;
    api
      .get("/warehouses")
      .then(({ data }) => {
        if (cancelled) return;
        const rows = data.data || [];
        setWarehouses(rows);
        const stored = localStorage.getItem("wms.activeWarehouseId");
        const selected = rows.find((warehouse) => String(warehouse._id) === stored);
        if (selected) setActiveWarehouseId(String(selected._id));
        else if (rows.length === 1) {
          const id = String(rows[0]._id);
          localStorage.setItem("wms.activeWarehouseId", id);
          setActiveWarehouseId(id);
        } else {
          localStorage.removeItem("wms.activeWarehouseId");
          setActiveWarehouseId("");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWarehouses([]);
          localStorage.removeItem("wms.activeWarehouseId");
          setActiveWarehouseId("");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeCompanyId, session]);

  useEffect(() => {
    if (!session || !companyContextReady || (companies.length > 1 && !activeCompanyId)) return;
    if (isSuperAdmin(session.user.role)) return;
    let cancelled = false;

    const canLocations = effectivePermissions.includes("locations.view");
    const canOrders = effectivePermissions.includes("orders.view");
    const canPurchaseOrders = effectivePermissions.includes("purchaseOrders.view");
    const canReceiving = effectivePermissions.includes("receiving.view");
    const canSuppliers = effectivePermissions.includes("suppliers.view");
    const canShipments = effectivePermissions.includes("shipping.view");
    const isCompanyAdminRole = activeCompany?.role === "company_admin";

    Promise.all([
      api.get("/products"),
      api.get("/inventory"),
      api.get("/reports/summary", { params: { year: summaryYear } }),
      api.get("/pallets").catch(() => null),
      canOrders ? api.get("/order").catch(() => null) : Promise.resolve(null),
      canSuppliers ? api.get("/suppliers").catch(() => null) : Promise.resolve(null),
      canLocations ? api.get("/locations").catch(() => null) : Promise.resolve(null),
      canPurchaseOrders ? api.get("/purchase-orders").catch(() => null) : Promise.resolve(null),
      canReceiving ? api.get("/grns").catch(() => null) : Promise.resolve(null),
      canShipments ? api.get("/shipments", { params: { limit: 1 } }).catch(() => null) : Promise.resolve(null),
      isCompanyAdminRole && activeCompanyId
        ? api.get(`/companies/${activeCompanyId}/members`).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(
        ([
          productsResponse,
          inventoryResponse,
          summaryResponse,
          palletsResponse,
          ordersResponse,
          suppliersResponse,
          locationsResponse,
          poResponse,
          grnResponse,
          shipmentResponse,
          membersResponse,
        ]) => {
          if (cancelled) return;
          const inventoryBySku = new Map(
            inventoryResponse.data.data.map((row) => [
              row._id,
              {
                availableQuantity: row.availableQuantity || 0,
                onHandQuantity: row.onHandQuantity || 0,
                quarantinedQuantity: row.quarantinedQuantity || 0,
                locations: Array.isArray(row.locations) ? row.locations.filter(Boolean) : [],
              },
            ])
          );
          setDashboardProducts(
            productsResponse.data.data.map((item) => {
              const stockInfo = inventoryBySku.get(item.skuNumber);
              const stock = stockInfo?.availableQuantity || 0;
              const reorderLevel = Number(item.reorderLevel || 0);
              return {
                id: item.skuNumber,
                name: item.name,
                category: item.department,
                skuNumber: item.skuNumber,
                stock,
                onHand: stockInfo?.onHandQuantity || 0,
                quarantined: stockInfo?.quarantinedQuantity || 0,
                locations: stockInfo?.locations || [],
                price: Number(item.price || 0),
                reorderLevel,
                status:
                  stock === 0
                    ? "Out of Stock"
                    : stock <= reorderLevel && reorderLevel > 0
                      ? "Low Stock"
                      : "In Stock",
              };
            })
          );
          setDashboardSummary(summaryResponse.data.data);
          const pallets = palletsResponse?.data?.data;
          const orders = ordersResponse?.data?.data || ordersResponse?.data?.allOrder || [];
          const suppliers = suppliersResponse?.data?.data || [];
          setDashboardOperational({
            pendingPutaway: Array.isArray(pallets)
              ? pallets.filter((pallet) => pallet.status === "received").length
              : null,
            openOrders: Array.isArray(orders)
              ? orders.filter(
                  (order) =>
                    !["delivered", "cancelled"].includes(String(order.status || "").toLowerCase())
                ).length
              : null,
            supplierCount: suppliersResponse ? suppliers.length : null,
          });
          setRoleExtras({
            locations: locationsResponse?.data?.data || [],
            orders: Array.isArray(orders) ? orders : [],
            purchaseOrders: poResponse?.data?.data || [],
            grns: grnResponse?.data?.data || [],
            suppliers: Array.isArray(suppliers) ? suppliers : [],
            members: membersResponse?.data?.data || [],
            shipmentsCount: Number.isFinite(shipmentResponse?.data?.count) ? shipmentResponse.data.count : null,
          });
        }
      )
      .catch(() => {
        if (cancelled) return;
        setDashboardProducts([]);
        setDashboardSummary(null);
        setDashboardOperational({ pendingPutaway: null, openOrders: null, supplierCount: null });
        setRoleExtras({
          locations: [],
          orders: [],
          purchaseOrders: [],
          grns: [],
          suppliers: [],
          members: [],
          shipmentsCount: null,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [
    session,
    companyContextReady,
    companies.length,
    activeCompanyId,
    activeWarehouseId,
    activeCompany?.role,
    effectivePermissions,
    summaryYear,
  ]);

  const handleCompanySelect = async (companyId) => {
    setCompanyContextError("");
    try {
      await api.post(`/companies/${companyId}/select`);
      localStorage.setItem("wms.activeCompanyId", companyId);
      localStorage.removeItem("wms.activeWarehouseId");
      setActiveCompanyId(companyId);
      setActiveWarehouseId("");
      setWarehouses([]);
      setDashboardProducts([]);
      setDashboardSummary(null);
    } catch (error) {
      localStorage.removeItem("wms.activeCompanyId");
      localStorage.removeItem("wms.activeWarehouseId");
      setActiveCompanyId("");
      setActiveWarehouseId("");
      setWarehouses([]);
      setDashboardProducts([]);
      setDashboardSummary(null);
      setCompanyContextError(error.response?.data?.message || "Could not select that company.");
    }
  };

  const handleAuthenticated = (payload) => {
    localStorage.setItem("wms.auth.token", payload.token);
    localStorage.setItem("wms.auth.user", JSON.stringify(payload.user));
    setSession({ token: payload.token, user: payload.user });
  };

  const handleLogout = () => {
    localStorage.removeItem("wms.auth.token");
    localStorage.removeItem("wms.auth.user");
    localStorage.removeItem("wms.activeCompanyId");
    localStorage.removeItem("wms.activeWarehouseId");
    setSession(null);
    setDashboardProducts([]);
    setDashboardSummary(null);
    setProfileMenuOpen(false);
    setNotificationsOpen(false);
  };

  const handleSessionUpdated = (updatedSession) => {
    localStorage.setItem("wms.auth.user", JSON.stringify(updatedSession.user));
    setSession(updatedSession);
  };

  const handleWarehouseSelect = (warehouseId) => {
    if (warehouseId) localStorage.setItem("wms.activeWarehouseId", warehouseId);
    else localStorage.removeItem("wms.activeWarehouseId");
    setActiveWarehouseId(warehouseId);
    setDashboardProducts([]);
    setDashboardSummary(null);
  };

  const handleCreateCompany = async (event) => {
    event.preventDefault();
    const name = newCompanyName.trim();
    if (name.length < 2) {
      setCompanyContextError("Company name must contain at least two characters.");
      return;
    }
    setCreatingCompany(true);
    setCompanyContextError("");
    try {
      const { data } = await api.post("/companies", { name });
      const created = data.data;
      await api.post(`/companies/${created.id}/select`);
      localStorage.setItem("wms.activeCompanyId", created.id);
      localStorage.removeItem("wms.activeWarehouseId");
      setCompanies((current) => [...current, created]);
      setActiveCompanyId(created.id);
      setActiveWarehouseId("");
      setNewCompanyName("");
      setShowCreateCompany(false);
    } catch (error) {
      setCompanyContextError(error.response?.data?.message || "Could not create the company.");
    } finally {
      setCreatingCompany(false);
    }
  };

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("wms.sidebarCollapsed", String(next));
      return next;
    });
  };

  const selectPage = (pageName) => {
    setActivePage(pageName);
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
    setProfileMenuOpen(false);
  };

  if (!authReady) {
    return (
      <div className="auth-loading">
        <div className="wf-loading-card">
          <WarehouseLoader />
        </div>
      </div>
    );
  }
  if (browserPath === "/register/company") return <CompanyRegistration onNavigate={navigatePath} />;
  if (browserPath === "/plans" && session && !isSuperAdmin(session.user.role)) return <BillingPlans companyId={activeCompanyId} onBack={() => navigatePath("/")} />;
  if (["/verify-email", "/reset-password", "/accept-invitation"].includes(browserPath))
    return <AccountActionPage path={browserPath} onNavigate={navigatePath} />;
  if (browserPath === "/legal/terms-draft")
    return <LegalDraft type="terms" onBack={() => navigatePath("/register/company")} />;
  if (browserPath === "/legal/privacy-draft")
    return <LegalDraft type="privacy" onBack={() => navigatePath("/register/company")} />;
  if (!session && browserPath === "/") {
    return (
      <Suspense
        fallback={
          <div className="auth-loading">
            <div className="wf-loading-card">
              <WarehouseLoader />
            </div>
          </div>
        }
      >
        <LandingPage onNavigate={navigatePath} />
      </Suspense>
    );
  }
  if (!session)
    return (
      <AuthPage
        onAuthenticated={handleAuthenticated}
        onNavigateCompanyRegistration={() => navigatePath("/register/company")}
      />
    );
  if (browserPath === "/registration/status") return <RegistrationStatus onLogout={handleLogout} />;
  if (session.user.mustChangePassword) {
    return (
      <PasswordChange
        session={session}
        onUpdated={handleSessionUpdated}
        onLogout={handleLogout}
      />
    );
  }
  if (isSuperAdmin(session.user.role)) {
    return (
      <Suspense
        fallback={
          <div className="auth-loading">
            <div className="wf-loading-card">
              <p>Loading Super Admin console…</p>
            </div>
          </div>
        }
      >
        <SuperAdminDashboard user={session.user} onLogout={handleLogout} />
      </Suspense>
    );
  }
  if (!companyContextReady) {
    return (
      <div className="auth-loading">
        <div className="wf-loading-card">
          <WarehouseLoader />
        </div>
      </div>
    );
  }
  if (companyContextError && companies.length <= 1) {
    return (
      <main className="company-select-page">
        <section className="company-select-card">
          <div className="company-select-brand">
            <BrandLogo variant="full" surface="light" size="md" />
          </div>
          <h1>Company access needs attention</h1>
          <p>{companyContextError}</p>
          <div className="company-select-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                setCompanyContextError("");
                setCompanyContextAttempt((attempt) => attempt + 1);
              }}
            >
              Try again
            </button>
            <button type="button" className="wf-secondary-btn" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </section>
      </main>
    );
  }
  if (companies.length > 1 && !activeCompanyId) {
    return (
      <main className="company-select-page">
        <section className="company-select-card">
          <div className="company-select-brand">
            <BrandLogo variant="full" surface="light" size="md" />
          </div>
          <h1>Select a company</h1>
          <p>Choose the company workspace you are authorized to use.</p>
          {companyContextError && <p className="data-error">{companyContextError}</p>}
          <div className="company-select-list">
            {companies.map((company) => (
              <button type="button" key={company.id} onClick={() => handleCompanySelect(company.id)}>
                <strong>{company.name}</strong>
                <span>
                  <span className="wf-mono-id">{company.slug}</span> ·{" "}
                  {company.role.replaceAll("_", " ")}
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="wf-secondary-btn" onClick={handleLogout}>
            Log out
          </button>
        </section>
      </main>
    );
  }

  const globalResults = dashboardProducts.filter((product) => {
    const query = globalSearch.trim().toLowerCase();
    if (!query) return false;
    return (
      product.name.toLowerCase().includes(query) ||
      product.skuNumber.toLowerCase().includes(query) ||
      product.category.toLowerCase().includes(query)
    );
  });

  const currentRole = activeCompany?.role || "warehouse_staff";
  const lowStockAlerts = dashboardProducts.filter(
    (product) => product.reorderLevel > 0 && product.stock <= product.reorderLevel
  );
  const notificationCount =
    lowStockAlerts.length + (dashboardOperational.pendingPutaway > 0 ? 1 : 0);

  const openInventoryProduct = (product) => {
    setInventorySearchTerm(product.name);
    setGlobalSearch("");
    setActivePage("Inventory");
  };

  return (
    <div className={`app-layout ${sidebarCollapsed ? "sidebar-is-collapsed" : ""} ${activePage === "Dashboard" ? "wf-dashboard-active" : ""}`}>
      {mobileMenuOpen && (
        <div
          className="wf-mobile-backdrop"
          role="presentation"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`sidebar ${sidebarCollapsed ? "collapsed" : ""} ${mobileMenuOpen ? "mobile-open" : ""}`}
      >
        <div className="sidebar-top">
          <div className="brand">
            {sidebarCollapsed ? (
              <BrandLogo variant="mark" surface="dark" size="sm" alt="WareFlow" />
            ) : (
              <BrandLogo variant="full" surface="dark" size="md" />
            )}
          </div>

          <button
            type="button"
            className="wf-collapse-btn"
            onClick={toggleSidebarCollapse}
            title={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
            aria-label={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>

          <button
            type="button"
            className="wf-mobile-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="wf-sidebar-profile-card">
          <div className="avatar">{session.user.name.slice(0, 2).toUpperCase()}</div>
          {!sidebarCollapsed && (
            <div className="profile-copy">
              <strong>{session.user.name}</strong>
              <span>{activeCompany?.role?.replaceAll("_", " ") || session.user.role}</span>
            </div>
          )}
        </div>

        <nav className="navigation-scroll" aria-label="Workspace navigation">
          {visibleGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              {!sidebarCollapsed && <div className="menu-label">{group.label}</div>}
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    type="button"
                    key={item.name}
                    className={`nav-item ${activePage === item.name ? "active" : ""}`}
                    onClick={() => selectPage(item.name)}
                    data-tooltip={sidebarCollapsed ? item.name : undefined}
                    aria-label={item.name}
                  >
                    <Icon size={18} />
                    {!sidebarCollapsed && <span>{item.name}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          {effectivePermissions.includes("company.settings.view") && (
            <button
              type="button"
              className={`nav-item ${activePage === "Settings" ? "active" : ""}`}
              onClick={() => selectPage("Settings")}
              data-tooltip={sidebarCollapsed ? "Settings" : undefined}
              aria-label="Settings"
            >
              <Settings size={18} />
              {!sidebarCollapsed && <span>Settings</span>}
            </button>
          )}

          <button
            className="wf-sidebar-logout"
            type="button"
            onClick={handleLogout}
            data-tooltip={sidebarCollapsed ? "Log out" : undefined}
            aria-label="Log out"
          >
            <LogOut size={17} />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">
        {/* TOP HEADER */}
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="wf-hamburger-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>

            <div className="topbar-title-block">
              <div className="topbar-breadcrumbs">
                <span>WareFlow</span>
                <ChevronRight size={13} />
                <span>{activeCompany?.name || "Workspace"}</span>
                <ChevronRight size={13} />
                <strong>{activePage}</strong>
              </div>
              <div className="topbar-context-pills">
                {activeCompany && (
                  <span className="wf-context-pill">
                    <Building2 size={12} /> {activeCompany.name}
                  </span>
                )}
                {warehouses.length > 0 && (
                  <span className="wf-context-pill warehouse">
                    <Warehouse size={12} />{" "}
                    {activeWarehouse ? activeWarehouse.name : "All authorized warehouses"}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="topbar-right">
            {companies.length === 0 && (
              <button
                className="company-create-btn"
                type="button"
                onClick={() => setShowCreateCompany(true)}
              >
                Create company
              </button>
            )}
            {companies.length > 0 && (
              <label className="company-switcher" title="Active company">
                <Building2 size={14} />
                <select
                  aria-label="Active company"
                  value={activeCompanyId}
                  onChange={(event) => handleCompanySelect(event.target.value)}
                >
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {warehouses.length > 0 && (
              <label className="company-switcher" title="Active warehouse scope">
                <Warehouse size={14} />
                <select
                  aria-label="Active warehouse"
                  value={activeWarehouseId}
                  onChange={(event) => handleWarehouseSelect(event.target.value)}
                >
                  <option value="">All authorized warehouses</option>
                  {warehouses.map((warehouse) => (
                    <option key={warehouse._id} value={warehouse._id}>
                      {warehouse.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* GLOBAL SEARCH */}
            <div className="search-box global-search">
              <Search size={16} />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search products, SKU, category..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
              />
              <kbd className="wf-search-kbd" aria-hidden="true">
                ⌘K
              </kbd>

              {globalSearch.trim() && (
                <div className="global-search-results">
                  {globalResults.length > 0 ? (
                    globalResults.slice(0, 8).map((product) => (
                      <button
                        type="button"
                        key={product.id}
                        onClick={() => openInventoryProduct(product)}
                      >
                        <div className="wf-product-cell">
                          <ProductThumbnail
                            name={product.name}
                            category={product.category}
                            size="sm"
                          />
                          <div className="wf-product-cell-text">
                            <strong>{product.name}</strong>
                            <span>
                              <span className="sku wf-inline-sku">{product.skuNumber}</span> ·{" "}
                              {product.category}
                            </span>
                          </div>
                        </div>
                        <StatusBadge status={product.status} />
                      </button>
                    ))
                  ) : (
                    <p>No matching products found.</p>
                  )}
                </div>
              )}
            </div>

            {/* NOTIFICATIONS */}
            <div className="wf-notif-wrap">
              <button
                type="button"
                className="wf-icon-btn"
                aria-label="Operational notifications"
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setNotificationsOpen((open) => !open);
                  setProfileMenuOpen(false);
                }}
              >
                <Bell size={18} />
                {notificationCount > 0 && (
                  <span className="wf-notif-badge">{Math.min(99, notificationCount)}</span>
                )}
              </button>

              {notificationsOpen && (
                <div className="wf-popover-menu wf-notif-popover">
                  <div className="wf-popover-head">
                    <strong>Operational Alerts</strong>
                    <small>Live counts from your authorized scope</small>
                  </div>
                  {dashboardOperational.pendingPutaway > 0 &&
                    effectivePermissions.includes("receiving.view") && (
                      <button type="button" onClick={() => selectPage("Receiving")}>
                        <ClipboardPlus size={15} />
                        <span>
                          {dashboardOperational.pendingPutaway} received pallet
                          {dashboardOperational.pendingPutaway === 1 ? "" : "s"} awaiting putaway
                        </span>
                      </button>
                    )}
                  {lowStockAlerts.slice(0, 4).map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => {
                        setInventorySearchTerm(item.name);
                        selectPage("Inventory");
                      }}
                    >
                      <AlertTriangle size={15} className="wf-warn-ico" />
                      <span>
                        {item.name} ({item.stock} left)
                      </span>
                    </button>
                  ))}
                  {notificationCount === 0 && (
                    <div className="wf-popover-empty">No low-stock or putaway alerts right now.</div>
                  )}
                </div>
              )}
            </div>

            {/* USER PROFILE DROPDOWN */}
            <div className="wf-user-menu-wrap">
              <button
                type="button"
                className="wf-user-trigger"
                aria-expanded={profileMenuOpen}
                onClick={() => {
                  setProfileMenuOpen((open) => !open);
                  setNotificationsOpen(false);
                }}
              >
                <span className="wf-user-avatar">
                  {session.user.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="wf-user-meta">
                  <strong>{session.user.name}</strong>
                  <small>{currentRole.replaceAll("_", " ")}</small>
                </span>
                <ChevronDown size={14} />
              </button>

              {profileMenuOpen && (
                <div className="wf-popover-menu">
                  <div className="wf-popover-head">
                    <strong>{session.user.name}</strong>
                    <small>{session.user.email}</small>
                    <span className="wf-role-chip">{currentRole.replaceAll("_", " ")}</span>
                  </div>
                  {effectivePermissions.includes("company.settings.view") && (
                    <button type="button" onClick={() => selectPage("Settings")}>
                      <Settings size={15} /> Settings
                    </button>
                  )}
                  <button type="button" className="wf-menu-danger" onClick={handleLogout}>
                    <LogOut size={15} /> Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {showCreateCompany && (
          <div
            className="company-modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowCreateCompany(false);
            }}
          >
            <form className="company-select-card company-create-form" onSubmit={handleCreateCompany}>
              <h1>Create your company</h1>
              <p>
                This creates a company workspace and makes you its Company Admin. Existing personal
                workspace records are not migrated automatically.
              </p>
              {companyContextError && <p className="data-error">{companyContextError}</p>}
              <label htmlFor="new-company-name">Company name</label>
              <input
                id="new-company-name"
                autoFocus
                maxLength={120}
                value={newCompanyName}
                onChange={(event) => setNewCompanyName(event.target.value)}
                required
              />
              <div className="company-create-actions">
                <button
                  type="button"
                  className="wf-secondary-btn"
                  onClick={() => setShowCreateCompany(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={creatingCompany}>
                  {creatingCompany ? "Creating…" : "Create company"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* PAGE CONTENT */}
        {activePage === "Dashboard" ? (
          <RoleDashboards
            role={currentRole}
            userName={session.user.name}
            activeCompany={activeCompany}
            activeCompanyId={activeCompanyId}
            warehouses={warehouses}
            effectivePermissions={effectivePermissions}
            dashboardProducts={dashboardProducts}
            dashboardSummary={dashboardSummary}
            dashboardOperational={dashboardOperational}
            roleExtras={roleExtras}
            summaryYear={summaryYear}
            onYearChange={setSummaryYear}
            onOpenPage={selectPage}
          />
        ) : activePage === "Team" ? (
          <Team
            key={`team:${activeCompanyId}`}
            companyId={activeCompanyId}
            permissionCatalog={effectivePermissions}
            onUpgrade={() => navigatePath("/plans")}
          />
        ) : activePage === "Products" ? (
          <Products
            key={`products:${activeCompanyId}:${activeWarehouseId}`}
            permissions={effectivePermissions}
          />
        ) : activePage === "Inventory" ? (
          <Inventory
            key={`inventory:${activeCompanyId}:${activeWarehouseId}`}
            searchTerm={inventorySearchTerm}
            permissions={effectivePermissions}
            warehouseId={activeWarehouseId}
          />
        ) : activePage === "Receiving" ? (
          <Receiving
            key={`receiving:${activeCompanyId}:${activeWarehouseId}`}
            permissions={effectivePermissions}
          />
        ) : activePage === "Purchase Orders" ? (
          <PurchaseOrders
            key={`purchase-orders:${activeCompanyId}:${activeWarehouseId}`}
            permissions={effectivePermissions}
          />
        ) : activePage === "Orders" || activePage === "Customers" ? (
          <Orders
            key={`${activePage.toLowerCase()}:${activeCompanyId}:${activeWarehouseId}`}
            initialTab={activePage === "Customers" ? "customers" : "orders"}
            permissions={effectivePermissions}
          />
        ) : activePage === "Settings" ? (
          <SettingsPage
            key={`settings:${activeCompanyId}:${activeWarehouseId}`}
            user={session.user}
            canManageBilling={activeCompany?.role === "company_admin"}
          />
        ) : (
          <OtherPages
            key={`${activePage}:${activeCompanyId}:${activeWarehouseId}`}
            activePage={activePage}
            permissions={effectivePermissions}
          />
        )}
      </main>
    </div>
  );
}

export default App;
