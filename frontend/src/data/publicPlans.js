/** Public catalog mirrored from backend/services/billingCatalog.js. Landing never invents prices. */
export const PUBLIC_PLANS = [
  {
    id: "pilot",
    name: "Pilot",
    amountRupees: 999,
    interval: "monthly",
    currency: "INR",
    blurb: "For a first warehouse and a small operations team.",
    features: ["Core warehouse workflows", "Inventory and order tracking"],
    limits: { seats: 3, warehouses: 1, skus: 1000, orders: 500 },
  },
  {
    id: "team",
    name: "Team",
    amountRupees: 2999,
    interval: "monthly",
    currency: "INR",
    highlighted: true,
    blurb: "For companies running more than one facility.",
    features: ["Core warehouse workflows", "Inventory and order tracking", "Multi-warehouse operations"],
    limits: { seats: 10, warehouses: 3, skus: 10000, orders: 5000 },
  },
  {
    id: "business",
    name: "Business",
    amountRupees: 6999,
    interval: "monthly",
    currency: "INR",
    blurb: "For higher volume, larger teams, and more sites.",
    features: [
      "Core warehouse workflows",
      "Inventory and order tracking",
      "Multi-warehouse operations",
      "Expanded team and volume limits",
    ],
    limits: { seats: 25, warehouses: 10, skus: 50000, orders: 25000 },
  },
];

export const PLAN_LIMIT_LABELS = {
  seats: "Team seats",
  warehouses: "Warehouses",
  skus: "Active SKUs",
  orders: "Orders per month",
};
