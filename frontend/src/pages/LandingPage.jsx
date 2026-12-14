import { ArrowRight, Check, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { BrandLogo } from "../components/BrandLogo";
import { PLAN_LIMIT_LABELS, PUBLIC_PLANS } from "../data/publicPlans";
import LottieWarehouse from "../components/LottieWarehouse";
import "./LandingPage.css";

const workflowSteps = [
  {
    id: "po",
    index: "01",
    title: "Purchase order",
    summary: "Inbound work starts with a supplier order.",
    detail:
      "Create or review a purchase order so arrivals can be matched to expected SKUs and quantities.",
  },
  {
    id: "receiving",
    index: "02",
    title: "Receive and inspect",
    summary: "Record what arrived, and what did not pass inspection.",
    detail:
      "Capture a goods receipt note, record quantities, and flag damaged or incorrect items for quarantine before accepted stock moves on.",
  },
  {
    id: "putaway",
    index: "03",
    title: "Putaway and inventory",
    summary: "Place stock in a location and keep quantities current.",
    detail:
      "Assign received pallets to warehouse locations. Inventory views distinguish on hand, available, reserved, picked, and quarantined quantities.",
  },
  {
    id: "fulfillment",
    index: "04",
    title: "Pick, pack, dispatch",
    summary: "Move reserved stock through outbound stages.",
    detail:
      "Create customer orders, reserve eligible stock, assign picking, pack, then dispatch. Delivery confirmation is a later step — not the same as a reservation or pick.",
  },
];

const visibilityItems = [
  {
    id: "receiving",
    title: "Receiving records",
    copy: "Purchase orders, received quantities, inspection outcomes, and items awaiting putaway.",
    mock: "receiving",
  },
  {
    id: "inventory",
    title: "Inventory by SKU and location",
    copy: "On hand, available, quarantined, reserved, and picked quantities with movement history.",
    mock: "inventory",
  },
  {
    id: "orders",
    title: "Order and shipment status",
    copy: "Order stages from draft and reservation through picking, packing, dispatch, and delivery.",
    mock: "orders",
  },
  {
    id: "roles",
    title: "Role-scoped workspaces",
    copy: "Company membership, warehouse assignments, and permissions shape which actions a teammate can take.",
    mock: "roles",
  },
];

const startSteps = [
  {
    n: "01",
    title: "Submit a company application",
    copy: "Provide company and initial administrator details. The application receives a reference for status follow-up.",
  },
  {
    n: "02",
    title: "Review and activation",
    copy: "A platform administrator reviews the application. Pending workspaces cannot be selected for warehouse operations.",
  },
  {
    n: "03",
    title: "Configure the workspace",
    copy: "The Company Admin selects the activated company and adds warehouses, locations, products, suppliers, and team memberships.",
  },
];

function ProductMock({ type }) {
  if (type === "inventory") {
    return (
      <div className="wf-mock" aria-hidden="true">
        <div className="wf-mock-bar">
          <span />
          <span />
          <span />
          <strong>Inventory</strong>
        </div>
        <div className="wf-mock-kpis">
          <div>
            <em>On hand</em>
            <b>—</b>
          </div>
          <div>
            <em>Available</em>
            <b>—</b>
          </div>
          <div>
            <em>Reserved</em>
            <b>—</b>
          </div>
        </div>
        <div className="wf-mock-table">
          <div>
            <span>SKU</span>
            <span>Location</span>
            <span>Status</span>
          </div>
          <div>
            <span>SKU-1042</span>
            <span>A-12-04</span>
            <span className="ok">Available</span>
          </div>
          <div>
            <span>SKU-2210</span>
            <span>QC-HOLD</span>
            <span className="warn">Quarantine</span>
          </div>
          <div>
            <span>SKU-0881</span>
            <span>B-03-11</span>
            <span className="ok">On hand</span>
          </div>
        </div>
      </div>
    );
  }
  if (type === "receiving") {
    return (
      <div className="wf-mock" aria-hidden="true">
        <div className="wf-mock-bar">
          <span />
          <span />
          <span />
          <strong>Receiving · GRN</strong>
        </div>
        <div className="wf-mock-list">
          <div>
            <b>PO-1842</b>
            <span>Awaiting inspection</span>
          </div>
          <div>
            <b>GRN-2209</b>
            <span>Partial receipt</span>
          </div>
          <div>
            <b>Pallet 18</b>
            <span>Ready for putaway</span>
          </div>
        </div>
      </div>
    );
  }
  if (type === "orders") {
    return (
      <div className="wf-mock" aria-hidden="true">
        <div className="wf-mock-bar">
          <span />
          <span />
          <span />
          <strong>Outbound orders</strong>
        </div>
        <ol className="wf-mock-stages">
          <li className="done">Reserved</li>
          <li className="done">Picking</li>
          <li className="now">Packing</li>
          <li>Dispatch</li>
        </ol>
      </div>
    );
  }
  return (
    <div className="wf-mock" aria-hidden="true">
      <div className="wf-mock-bar">
        <span />
        <span />
        <span />
        <strong>Workspace access</strong>
      </div>
      <div className="wf-mock-roles">
        <div>
          <b>Company Admin</b>
          <span>Settings, team, billing</span>
        </div>
        <div>
          <b>Warehouse staff</b>
          <span>Receiving, putaway, picks</span>
        </div>
        <div>
          <b>Assigned warehouses</b>
          <span>Scope limited to authorized sites</span>
        </div>
      </div>
    </div>
  );
}

export function LandingPage({ onNavigate }) {
  const [activeStep, setActiveStep] = useState(workflowSteps[0].id);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const active = workflowSteps.find((step) => step.id === activeStep) || workflowSteps[0];

  const go = (path) => {
    setMenuOpen(false);
    if (onNavigate) onNavigate(path);
    else window.location.assign(path);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const nodes = document.querySelectorAll(".wf-reveal");
    if (!nodes.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      nodes.forEach((node) => node.classList.add("is-visible"));
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -8% 0px" }
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="wf-site">
      <header className={`wf-nav${scrolled ? " is-scrolled" : ""}`}>
        <div className="wf-nav-inner">
          <a className="wf-nav-brand" href="#home" aria-label="WareFlow home">
            <BrandLogo variant="full" surface="light" size="sm" />
          </a>
          <nav className="wf-nav-links" aria-label="Main navigation">
            <a href="#product">Product</a>
            <a href="#workflow">Workflow</a>
            <a href="#visibility">Visibility</a>
            <a href="#pricing">Pricing</a>
            <a href="#getting-started">Getting started</a>
          </nav>
          <div className="wf-nav-actions">
            <button type="button" className="wf-link-btn" onClick={() => go("/login")}>
              Sign in
            </button>
            <button type="button" className="wf-btn wf-btn-primary wf-btn-sm" onClick={() => go("/register/company")}>
              Apply for workspace
            </button>
            <button
              type="button"
              className="wf-nav-toggle"
              aria-expanded={menuOpen}
              aria-controls="wf-mobile-nav"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="wf-mobile-nav" id="wf-mobile-nav">
          <a href="#product" onClick={closeMenu}>
            Product
          </a>
          <a href="#workflow" onClick={closeMenu}>
            Workflow
          </a>
          <a href="#visibility" onClick={closeMenu}>
            Visibility
          </a>
          <a href="#pricing" onClick={closeMenu}>
            Pricing
          </a>
          <a href="#getting-started" onClick={closeMenu}>
            Getting started
          </a>
          <button type="button" className="wf-link-btn" onClick={() => go("/login")}>
            Sign in
          </button>
          <button type="button" className="wf-btn wf-btn-primary" onClick={() => go("/register/company")}>
            Apply for workspace
          </button>
        </div>
      )}

      <main>
        <section className="wf-hero" id="home">
          <div className="wf-hero-copy wf-reveal">
            <p className="wf-kicker">Warehouse management platform</p>
            <h1>Complete visibility across every warehouse operation.</h1>
            <p className="wf-lede">
              Manage procurement, receiving, inventory, warehouse operations and order fulfillment through one connected
              platform.
            </p>
            <div className="wf-hero-actions">
              <button type="button" className="wf-btn wf-btn-primary" onClick={() => go("/register/company")}>
                Apply for workspace <ArrowRight size={16} />
              </button>
              <a className="wf-ghost-link" href="#workflow">
                See the workflow
              </a>
            </div>
            <p className="wf-fine">Company applications are reviewed before a workspace is activated.</p>
          </div>
          <div className="wf-hero-visual wf-reveal">
            <LottieWarehouse className="w-full h-full" speed={1} />
          </div>
        </section>

        <section className="wf-band" id="product">
          <div className="wf-split wf-reveal">
            <div>
              <p className="wf-kicker">Product overview</p>
              <h2>One workspace for inbound, storage, and outbound work.</h2>
              <p className="wf-body">
                WareFlow connects purchase orders, goods receipts, location-based inventory, and customer orders so teams
                can see what arrived, where it is, and what has shipped — without treating a reservation as a shipment.
              </p>
              <ul className="wf-plain-list">
                <li>Company and warehouse scoped records</li>
                <li>Role-based permissions for operational actions</li>
                <li>Inventory states that match how a warehouse actually works</li>
              </ul>
            </div>
            <ProductMock type="inventory" />
          </div>
        </section>

        <section className="wf-section" id="workflow">
          <div className="wf-section-intro wf-reveal">
            <p className="wf-kicker">Warehouse workflow</p>
            <h2>From purchase order to delivery record.</h2>
            <p className="wf-body">Each step uses records created in the previous part of the flow.</p>
          </div>
          <div className="wf-timeline" role="tablist" aria-label="Warehouse workflow">
            {workflowSteps.map((step, index) => (
              <button
                key={step.id}
                id={`wf-tab-${step.id}`}
                type="button"
                role="tab"
                aria-selected={activeStep === step.id}
                aria-controls="wf-workflow-panel"
                className={`wf-timeline-step${activeStep === step.id ? " is-active" : ""}`}
                onClick={() => setActiveStep(step.id)}
                onKeyDown={(event) => {
                  const next =
                    event.key === "ArrowRight"
                      ? (index + 1) % workflowSteps.length
                      : event.key === "ArrowLeft"
                        ? (index - 1 + workflowSteps.length) % workflowSteps.length
                        : -1;
                  if (next >= 0) {
                    event.preventDefault();
                    setActiveStep(workflowSteps[next].id);
                    document.getElementById(`wf-tab-${workflowSteps[next].id}`)?.focus();
                  }
                }}
              >
                <span>{step.index}</span>
                <strong>{step.title}</strong>
              </button>
            ))}
          </div>
          <div className="wf-timeline-detail" id="wf-workflow-panel" role="tabpanel" aria-labelledby={`wf-tab-${active.id}`}>
            <h3>{active.title}</h3>
            <p className="wf-lead">{active.summary}</p>
            <p>{active.detail}</p>
          </div>
        </section>

        <section className="wf-band" id="visibility">
          <div className="wf-section-intro wf-reveal">
            <p className="wf-kicker">Operational visibility</p>
            <h2>See the details a team needs to act.</h2>
            <p className="wf-body">Workspace pages show operational records in the context of a selected company and warehouse.</p>
          </div>
          <div className="wf-visibility-grid">
            {visibilityItems.map((item) => (
              <article key={item.id} className="wf-visibility-item wf-reveal">
                <ProductMock type={item.mock} />
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="wf-section" id="getting-started">
          <div className="wf-section-intro wf-reveal">
            <p className="wf-kicker">Getting started</p>
            <h2>Apply, get reviewed, then set up the workspace.</h2>
            <p className="wf-body">Registration does not create stock, warehouses, or orders. Those records are added after activation.</p>
          </div>
          <ol className="wf-start">
            {startSteps.map((step) => (
              <li key={step.n} className="wf-reveal">
                <span>{step.n}</span>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </li>
            ))}
          </ol>
          <p className="wf-fine">Email verification and government identity checks are not configured for this deployment.</p>
        </section>

        <section className="wf-band" id="pricing">
          <div className="wf-section-intro wf-reveal">
            <p className="wf-kicker">Subscription</p>
            <h2>Plans that match how a warehouse team grows.</h2>
            <p className="wf-body">
              Monthly plans, priced in INR before applicable GST. A 14-day trial is available once per company after the
              workspace is activated. Checkout is completed inside a signed-in company workspace.
            </p>
          </div>
          <div className="wf-plans">
            {PUBLIC_PLANS.map((plan) => (
              <article key={plan.id} className={`wf-plan${plan.highlighted ? " is-featured" : ""}`}>
                {plan.highlighted && <p className="wf-plan-tag">Most used</p>}
                <h3>{plan.name}</h3>
                <p className="wf-plan-blurb">{plan.blurb}</p>
                <p className="wf-plan-price">
                  ₹{plan.amountRupees.toLocaleString("en-IN")}
                  <small> / month</small>
                </p>
                <ul>
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <Check size={15} aria-hidden="true" />
                      {feature}
                    </li>
                  ))}
                  {Object.entries(plan.limits).map(([key, value]) => (
                    <li key={key}>
                      <Check size={15} aria-hidden="true" />
                      {value.toLocaleString("en-IN")} {PLAN_LIMIT_LABELS[key] || key}
                    </li>
                  ))}
                </ul>
                <button type="button" className="wf-btn wf-btn-primary wf-btn-block" onClick={() => go("/register/company")}>
                  Apply for workspace
                </button>
              </article>
            ))}
          </div>
          <p className="wf-fine wf-center">
            Secure checkout is available to Company Admins after activation. This page presents the catalog only — it does
            not process payment.
          </p>
        </section>

        <section className="wf-close" id="final-cta">
          <div className="wf-reveal">
            <p className="wf-kicker wf-kicker-light">WareFlow WMS</p>
            <h2>Start with a company workspace application.</h2>
            <p>After review and activation, your team can set up warehouse records and begin using supported workflows.</p>
            <div className="wf-hero-actions">
              <button type="button" className="wf-btn wf-btn-light" onClick={() => go("/register/company")}>
                Apply for workspace <ArrowRight size={16} />
              </button>
              <button type="button" className="wf-link-btn wf-link-light" onClick={() => go("/login")}>
                Sign in
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="wf-footer">
        <div className="wf-footer-brand">
          <BrandLogo variant="full" surface="light" size="sm" />
          <p>Warehouse operations, from receiving dock to delivery record.</p>
        </div>
        <nav aria-label="Footer">
          <a href="#product">Product</a>
          <a href="#workflow">Workflow</a>
          <a href="#pricing">Pricing</a>
          <button type="button" onClick={() => go("/login")}>
            Sign in
          </button>
          <button type="button" onClick={() => go("/legal/privacy-draft")}>
            Privacy notice draft
          </button>
          <button type="button" onClick={() => go("/legal/terms-draft")}>
            Terms draft
          </button>
        </nav>
        <p className="wf-footer-copy">© 2026 WareFlow</p>
      </footer>
    </div>
  );
}

export default LandingPage;
