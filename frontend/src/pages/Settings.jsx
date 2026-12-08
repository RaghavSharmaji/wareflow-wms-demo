import { useEffect, useState } from "react";
import { User, Warehouse, Bell, Save, RotateCcw, CreditCard, ShieldCheck } from "lucide-react";
import { PageHeader } from "../components/ui";
import api, { getApiError } from "../api";
import "./Settings.css";

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve();
  const existing = document.querySelector('script[data-razorpay-checkout="true"]');
  if (existing) return new Promise((resolve, reject) => {
    existing.addEventListener("load", resolve, { once: true });
    existing.addEventListener("error", reject, { once: true });
  });
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpayCheckout = "true";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded."));
    document.body.appendChild(script);
  });
}

function Settings({ user, canManageBilling = false }) {
  const [profile, setProfile] = useState(() => ({
    name: user?.name || "",
    email: user?.email || "",
    role: user?.role === "admin" ? "Administrator" : "Staff",
  }));

  const [warehouse, setWarehouse] = useState({
    name: "WareFlow Main Warehouse",
    currency: "INR (₹)",
    timezone: "Asia/Kolkata",
  });

  const [notifications, setNotifications] = useState({
    lowStock: true,
    orderUpdates: true,
    emailNotifications: false,
  });

  const [saved, setSaved] = useState(false);
  const [billing, setBilling] = useState(null);
  const [billingError, setBillingError] = useState("");
  const [checkoutMessage, setCheckoutMessage] = useState("");
  const [checkoutPlan, setCheckoutPlan] = useState("");

  useEffect(() => {
    if (!canManageBilling) return undefined;
    let cancelled = false;
    api.get("/billing/summary")
      .then((response) => { if (!cancelled) setBilling(response.data.data); })
      .catch((error) => { if (!cancelled) setBillingError(getApiError(error)); });
    return () => { cancelled = true; };
  }, [canManageBilling]);

  const refreshBilling = async () => {
    const response = await api.get("/billing/summary");
    setBilling(response.data.data);
  };

  const openTestCheckout = async (planId) => {
    if (checkoutPlan) return;
    setCheckoutPlan(planId);
    setCheckoutMessage("");
    try {
      const idempotencyKey = window.crypto?.randomUUID?.() || `checkout-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
      const orderResponse = await api.post("/billing/checkout", { planId }, { headers: { "Idempotency-Key": idempotencyKey } });
      const order = orderResponse.data.data;
      await loadRazorpayCheckout();
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        order_id: order.orderId,
        name: "WareFlow",
        description: `${billing.plans.find((plan) => plan.id === planId)?.name || "WareFlow"} monthly plan · Test Mode`,
        prefill: { name: user?.name || "", email: user?.email || "" },
        notes: { plan: planId, billing_interval: "monthly" },
        theme: { color: "#2563eb" },
        handler: async (paymentResponse) => {
          try {
            const result = await api.post("/billing/verify-checkout", paymentResponse);
            if (result.data.data.accessStatus === "active") {
              setCheckoutMessage("The captured payment was confirmed. Your plan is active.");
            } else {
              setCheckoutMessage("Checkout signature verified. Plan access updates after the captured-payment webhook is processed.");
            }
            for (let attempt = 0; attempt < 6; attempt += 1) {
              await new Promise((resolve) => window.setTimeout(resolve, 1200));
              await refreshBilling();
              if (attempt < 5) {
                const current = await api.get("/billing/summary");
                if (current.data.data.subscription.status === "active"
                  && current.data.data.subscription.razorpayOrderId === order.orderId) break;
              }
            }
          } catch (error) {
            setCheckoutMessage(getApiError(error));
          } finally { setCheckoutPlan(""); }
        },
        modal: { ondismiss: () => setCheckoutPlan("") },
      });
      checkout.on("payment.failed", () => {
        setCheckoutMessage("The Test Mode payment did not complete. You can try again.");
        setCheckoutPlan("");
      });
      checkout.open();
    } catch (error) {
      setBillingError(getApiError(error));
      setCheckoutPlan("");
    }
  };

  const formatBillingDate = (value) => value
    ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(value))
    : null;

  const handleProfileChange = (e) => {
    setProfile({ ...profile, [e.target.name]: e.target.value });
    setSaved(false);
  };

  const handleWarehouseChange = (e) => {
    setWarehouse({ ...warehouse, [e.target.name]: e.target.value });
    setSaved(false);
  };

  const handleNotificationChange = (name) => {
    setNotifications({
      ...notifications,
      [name]: !notifications[name],
    });
    setSaved(false);
  };

  const handleSave = () => {
    setSaved(true);
  };

  const handleReset = () => {
    setProfile({
      name: user?.name || "",
      email: user?.email || "",
      role: user?.role === "admin" ? "Administrator" : "Staff",
    });

    setWarehouse({
      name: "WareFlow Main Warehouse",
      currency: "INR (₹)",
      timezone: "Asia/Kolkata",
    });

    setNotifications({
      lowStock: true,
      orderUpdates: true,
      emailNotifications: false,
    });

    setSaved(false);
  };

  return (
    <section className="settings-page">
      <PageHeader
        eyebrow="WORKSPACE PREFERENCES"
        title="Settings"
        subtitle="Manage your account details, warehouse display preferences, and alert notifications."
      />

      {saved && <div className="settings-success">Settings saved successfully!</div>}

      {canManageBilling && (
        <section className="settings-card billing-card" aria-labelledby="billing-heading">
          <div className="settings-card-heading">
            <div className="settings-icon wf-tone-blue"><CreditCard size={19} /></div>
            <div>
              <h3 id="billing-heading">Plan and billing</h3>
              <p>Company subscription, plan limits, and secure Test Mode checkout.</p>
            </div>
          </div>
          {!billing && !billingError ? <p className="billing-message">Loading billing details…</p> : null}
          {billingError ? <p className="billing-message billing-error" role="alert">{billingError}</p> : null}
          {billing && (
            <>
              <div className="billing-current">
                <div>
                  <span className="billing-label">Current plan</span>
                  <strong>{billing.plans.find((plan) => plan.id === billing.subscription.plan)?.name || billing.subscription.plan} · {billing.subscription.status.replaceAll("_", " ")}</strong>
                </div>
                {billing.subscription.paidThroughAt && (
                  <div>
                    <span className="billing-label">Paid through</span>
                    <strong>{formatBillingDate(billing.subscription.paidThroughAt)}</strong>
                  </div>
                )}
                {billing.subscription.trialEndsAt && billing.subscription.status === "trialing" && (
                  <div>
                    <span className="billing-label">Trial ends</span>
                    <strong>{formatBillingDate(billing.subscription.trialEndsAt)}</strong>
                  </div>
                )}
              </div>
              <div className="billing-plan-grid">
                {billing.plans.map((plan) => (
                  <article className={`billing-plan ${billing.subscription.plan === plan.id ? "is-current" : ""}`} key={plan.id}>
                    <div className="billing-plan-topline">
                      <h4>{plan.name}</h4>
                      {billing.subscription.plan === plan.id && <span className="billing-current-pill">Current</span>}
                    </div>
                    <p className="billing-price">₹{plan.amountRupees.toLocaleString("en-IN")}<span>/ month</span></p>
                    <p className="billing-tax-note">Plus applicable GST</p>
                    <ul>
                      <li>{plan.limits.seats.toLocaleString("en-IN")} seats</li>
                      <li>{plan.limits.warehouses.toLocaleString("en-IN")} warehouses</li>
                      <li>{plan.limits.skus.toLocaleString("en-IN")} active SKUs</li>
                      <li>{plan.limits.orders.toLocaleString("en-IN")} orders / month</li>
                    </ul>
                    <button type="button" className="primary-btn billing-checkout-btn"
                      disabled={!billing.checkoutEnabled || Boolean(checkoutPlan)}
                      onClick={() => openTestCheckout(plan.id)}>
                      {checkoutPlan === plan.id ? "Opening Test Checkout…" : "Continue in Test Mode"}
                    </button>
                  </article>
                ))}
              </div>
              <p className="billing-tax-notice"><ShieldCheck size={15} /> {billing.taxNotice}</p>
              {!billing.checkoutEnabled && <p className="billing-message">Test checkout is not configured on this server yet. Only Test Mode key IDs are accepted.</p>}
              {checkoutMessage && <p className="billing-message" role="status">{checkoutMessage}</p>}
            </>
          )}
        </section>
      )}

      <div className="settings-card">
        <div className="settings-card-heading">
          <div className="settings-icon wf-tone-blue">
            <User size={19} />
          </div>
          <div>
            <h3>Profile Settings</h3>
            <p>Manage your administrator account details.</p>
          </div>
        </div>

        <div className="settings-form-grid">
          <div className="settings-field">
            <label>Full Name</label>
            <input
              type="text"
              name="name"
              value={profile.name}
              onChange={handleProfileChange}
              placeholder="Enter your name"
            />
          </div>

          <div className="settings-field">
            <label>Email Address</label>
            <input
              type="email"
              name="email"
              value={profile.email}
              onChange={handleProfileChange}
              placeholder="Enter your email"
            />
          </div>

          <div className="settings-field">
            <label>Role</label>
            <input type="text" name="role" value={profile.role} readOnly />
          </div>
        </div>
      </div>

      <div className="settings-card">
        <div className="settings-card-heading">
          <div className="settings-icon wf-tone-violet">
            <Warehouse size={19} />
          </div>
          <div>
            <h3>Warehouse Preferences</h3>
            <p>Configure your warehouse information and regional defaults.</p>
          </div>
        </div>

        <div className="settings-form-grid">
          <div className="settings-field">
            <label>Warehouse Name</label>
            <input
              type="text"
              name="name"
              value={warehouse.name}
              onChange={handleWarehouseChange}
              placeholder="Enter warehouse name"
            />
          </div>

          <div className="settings-field">
            <label>Currency</label>
            <select name="currency" value={warehouse.currency} onChange={handleWarehouseChange}>
              <option value="INR (₹)">INR (₹) - Indian Rupee</option>
              <option value="USD ($)">USD ($) - US Dollar</option>
              <option value="EUR (€)">EUR (€) - Euro</option>
            </select>
          </div>

          <div className="settings-field">
            <label>Timezone</label>
            <select name="timezone" value={warehouse.timezone} onChange={handleWarehouseChange}>
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New York</option>
              <option value="Europe/London">Europe/London</option>
            </select>
          </div>
        </div>
      </div>

      <div className="settings-card">
        <div className="settings-card-heading">
          <div className="settings-icon wf-tone-pink">
            <Bell size={19} />
          </div>
          <div>
            <h3>Notification Preferences</h3>
            <p>Choose which updates you want to receive.</p>
          </div>
        </div>

        <div className="notification-list">
          <div className="notification-row">
            <div>
              <h4>Low Stock Alerts</h4>
              <p>Get notified when product stock is running low.</p>
            </div>
            <label className="settings-switch">
              <input
                type="checkbox"
                checked={notifications.lowStock}
                onChange={() => handleNotificationChange("lowStock")}
              />
              <span className="settings-slider"></span>
            </label>
          </div>

          <div className="notification-row">
            <div>
              <h4>Order Updates</h4>
              <p>Receive notifications about order status changes.</p>
            </div>
            <label className="settings-switch">
              <input
                type="checkbox"
                checked={notifications.orderUpdates}
                onChange={() => handleNotificationChange("orderUpdates")}
              />
              <span className="settings-slider"></span>
            </label>
          </div>

          <div className="notification-row">
            <div>
              <h4>Email Notifications</h4>
              <p>Receive warehouse updates through email.</p>
            </div>
            <label className="settings-switch">
              <input
                type="checkbox"
                checked={notifications.emailNotifications}
                onChange={() => handleNotificationChange("emailNotifications")}
              />
              <span className="settings-slider"></span>
            </label>
          </div>
        </div>
      </div>

      <div className="settings-actions">
        <button type="button" className="wf-secondary-btn" onClick={handleReset}>
          <RotateCcw size={15} />
          Reset
        </button>

        <button type="button" className="primary-btn" onClick={handleSave}>
          <Save size={15} />
          Save Changes
        </button>
      </div>
    </section>
  );
}

export default Settings;
