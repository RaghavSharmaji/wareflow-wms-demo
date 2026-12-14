export const APP_URL = (import.meta.env.VITE_APP_URL || "").replace(/\/$/, "");

export const WAREHOUSE_SCENES = [
  {
    id: "receiving",
    index: "01",
    zone: "TRUCK_DOCK // INBOUND",
    headline: "Every Arrival.\nAccounted For.",
    accent: "#00e5ff", // Electric Cyan
    accentSecondary: "#f59e0b", // Amber for Quality Inspection
    cameraPos: [15.5, 4.6, 5.2],
    lookAt: [8.0, 1.2, -5.5],
    capabilities: [
      "Purchase Orders & Suppliers",
      "Goods Receipt Notes (GRN)",
      "Partial & Full Receiving",
      "Quality Inspection & Quarantine",
    ],
    telemetry: "DOCK_02 // GRN_VERIFICATION -> QC_GATE",
    align: "left",
  },
  {
    id: "storage",
    index: "02",
    zone: "RACKS_A–F // INVENTORY",
    headline: "Know Exactly Where\nEverything Lives.",
    accent: "#3b82f6", // Vibrant Blue
    accentSecondary: "#60a5fa",
    cameraPos: [8.0, 3.0, -8.5],
    lookAt: [8.0, 1.5, -24.5],
    capabilities: [
      "Real-Time Inventory Visibility",
      "Unique SKU & Location Control",
      "Available, Reserved & Quarantined",
      "Stock Reservations & Movements",
    ],
    telemetry: "AISLE_CD // RACKS A–F · PALLET LEDGER",
    align: "right",
  },
  {
    id: "operations",
    index: "03",
    zone: "FLEET_OPS // PUTAWAY",
    headline: "Every Movement.\nFully Tracked.",
    accent: "#a3e635", // Neon Lime
    accentSecondary: "#bef264",
    cameraPos: [8.5, 3.0, -10.5],
    lookAt: [4.2, 1.0, -16.8],
    capabilities: [
      "Location-Scoped Putaway",
      "Pallet & Bin Location Management",
      "Floor Task Execution",
      "Idempotent Movement History",
    ],
    telemetry: "FORKLIFT_A & C // PUTAWAY_SYNC",
    align: "left",
  },
  {
    id: "packing",
    index: "04",
    zone: "CONVEYOR // FULFILLMENT",
    headline: "From Pick to Pack\nto Dispatch.",
    accent: "#a855f7", // Vivid Violet
    accentSecondary: "#c084fc",
    cameraPos: [14.2, 3.4, -34.2],
    lookAt: [7.8, 1.1, -40.8],
    capabilities: [
      "Customer Order Processing",
      "Picker Assignment & Short-Pick Release",
      "4-Station Packing Workflow",
      "Order Status Tracking",
    ],
    telemetry: "CONVEYOR_LINE // STATIONS 01–04",
    align: "left",
  },
  {
    id: "dispatch",
    index: "05",
    zone: "DISPATCH_BAY // OUTBOUND",
    headline: "Every Order Leaves\nWith Confidence.",
    accent: "#ff6b2b", // Bright Orange
    accentSecondary: "#fb923c",
    cameraPos: [8.2, 3.2, -39.5],
    lookAt: [11.5, 1.2, -45.2],
    capabilities: [
      "Outbound Order Fulfillment",
      "Single-Point Dispatch Deduction",
      "Shipment Creation & Tracking",
      "Delivery Confirmation",
    ],
    telemetry: "DISPATCH_DOOR // SHIPMENT_CONFIRMED",
    align: "right",
  },
  {
    id: "visibility",
    index: "06",
    zone: "CAM_GRID_06 // ANALYTICS",
    headline: "Your Entire Warehouse.\nOne Connected View.",
    accent: "#22d3ee", // Cyan & White
    accentSecondary: "#f8fafc",
    cameraPos: [8.0, 3.85, -3.5],
    lookAt: [8.0, 1.1, -28.0],
    capabilities: [
      "Company & Warehouse Scoped Reports",
      "GRN Receipts vs. Dispatch Totals",
      "7-Role RBAC & Tenant Isolation",
      "Audit Trail & Super Admin Governance",
    ],
    telemetry: "CCTV_NODES 01–06 // SCOPED TELEMETRY",
    align: "left",
  },
  {
    id: "cta",
    index: "07",
    zone: "WAREFLOW_WMS // PLATFORM",
    headline: "Make Every Warehouse\nMovement Count.",
    subheadline:
      "Bring your inventory, people and operations together with one intelligent warehouse management platform.",
    accent: "#00e5ff",
    accentSecondary: "#a855f7",
    cameraPos: [25.5, 11.5, 18.5],
    lookAt: [7.5, 1.5, -16.0],
    capabilities: [],
    telemetry: "FULL_FACILITY // READY FOR ACTIVATION",
    align: "center",
  },
];

export const RACK_HOTSPOTS = [
  { id: "Rack_A", label: "RACK_A", pos: [0.88, 3.05, -24.0], note: "Zone A · Palletized SKUs" },
  { id: "Rack_B", label: "RACK_B", pos: [5.07, 3.05, -24.0], note: "Zone B · High-Turn Stock" },
  { id: "Rack_C", label: "RACK_C", pos: [6.22, 3.05, -24.0], note: "Zone C · Reserved Inventory" },
  { id: "Rack_D", label: "RACK_D", pos: [9.77, 3.05, -24.0], note: "Zone D · Bulk Cartons & Drums" },
  { id: "Rack_E", label: "RACK_E", pos: [10.93, 3.05, -24.0], note: "Zone E · Replenishment Bay" },
  { id: "Rack_F", label: "RACK_F", pos: [15.13, 3.05, -24.0], note: "Zone F · Outbound Staging" },
];

export const SURVEILLANCE_CAMS = [
  { id: "CAM_01", label: "CAM_01 // DOCKS", pos: [1.5, 3.55, -2.0], target: [8.0, 1.0, -7.0] },
  { id: "CAM_02", label: "CAM_02 // AISLE_AB", pos: [2.8, 3.55, -15.5], target: [2.8, 1.2, -26.0] },
  { id: "CAM_03", label: "CAM_03 // AISLE_CD", pos: [8.0, 3.55, -15.5], target: [8.0, 1.2, -26.0] },
  { id: "CAM_04", label: "CAM_04 // AISLE_EF", pos: [13.0, 3.55, -15.5], target: [13.0, 1.2, -26.0] },
  { id: "CAM_05", label: "CAM_05 // PACKING", pos: [2.2, 3.55, -36.5], target: [8.0, 1.0, -41.5] },
  { id: "CAM_06", label: "CAM_06 // DISPATCH", pos: [14.2, 3.55, -43.5], target: [8.5, 1.0, -44.8] },
];

export const INTERACTIVE_OBJECTS = [
  {
    match: /Truck_Dock/i,
    title: "Receiving & Dispatch Trucks",
    color: "#00e5ff",
    detail: "Linked to Purchase Orders, Goods Receipt Notes (GRN), and outbound Shipments.",
  },
  {
    match: /Rack_[A-F]|Stock_[A-F]/i,
    title: "Storage Racks A–F",
    color: "#3b82f6",
    detail: "Location-based inventory tracking available, reserved, picked, and quarantined stock.",
  },
  {
    match: /Forklift_[A-C]|ElectricPalletTruck/i,
    title: "Material Handling Fleet",
    color: "#a3e635",
    detail: "Putaway & location movements logged with idempotency keys and movement history.",
  },
  {
    match: /Conveyor|PackingStation|Worker_Packer|StretchWrapper/i,
    title: "Conveyor & 4 Packing Tables",
    color: "#a855f7",
    detail: "Order picking, short-pick release, packing, and dispatch preparation.",
  },
  {
    match: /DockChecker|Supervisor|InventoryManager|InventoryClerk|Worker_/i,
    title: "Warehouse Team & Roles",
    color: "#ff6b2b",
    detail: "7-role RBAC across Warehouse Staff, Managers, Procurement, Inventory, and Auditors.",
  },
];

export const PRICING_PLANS = [
  {
    name: "Pilot",
    price: "999",
    note: "For a focused first warehouse.",
    limits: ["3 team seats", "1 warehouse", "1,000 active SKUs", "500 orders / month"],
  },
  {
    name: "Team",
    price: "2,999",
    note: "For growing, connected operations.",
    featured: true,
    limits: ["10 team seats", "3 warehouses", "10,000 active SKUs", "5,000 orders / month"],
  },
  {
    name: "Business",
    price: "6,999",
    note: "For larger, multi-site teams.",
    limits: ["25 team seats", "10 warehouses", "50,000 active SKUs", "25,000 orders / month"],
  },
];
