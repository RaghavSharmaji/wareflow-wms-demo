# From Chaos to Control: How a Company Manages Its Warehouse with WareFlow

*A storytelling walkthrough, told through the WareFlow landing page.*

---

## Chapter 1 — The warehouse that ran on paper and hope

Maya runs operations at **SwiftHome Distributors**, a growing home-goods company. Their warehouse is busy — pallets arrive at the dock, boxes go out to customers, and SKUs move between shelves every day. But nothing is connected.

Purchase orders live in email inboxes. Receiving is scribbled on clipboards. Inventory is a spreadsheet that no one trusts. A "reserved" box gets sold twice. A damaged pallet gets put on a shelf and shipped anyway. Maya spends her afternoons on the phone asking, *"Where is PO-1842? Did we receive it? Is it actually on the shelf?"*

One evening, after another mis-shipment, Maya pulls up the **WareFlow landing page**.

The hero section greets her with a line that feels like it was written for her:

> **"Complete visibility across every warehouse operation."**

Below it, the sub-headline speaks directly to her pain:

> Manage procurement, receiving, inventory, warehouse operations and order fulfillment through one connected platform.

She clicks **"Apply for workspace."**

---

## Chapter 2 — Getting started: apply, get reviewed, set up

The landing page's *Getting started* section lays out the path Maya will take:

1. **Submit a company application** — Maya provides SwiftHome's details and an initial administrator. The application receives a reference number she can use to follow up.
2. **Review and activation** — A platform administrator reviews the application. Until it's activated, SwiftHome is "pending" and cannot be used for warehouse operations. This is by design: no stock, no warehouses, no orders exist yet.
3. **Configure the workspace** — Once activated, Maya (the Company Admin) selects SwiftHome and adds warehouses, locations, products, suppliers, and team memberships.

Maya submits the application. A few days later, SwiftHome is activated. She logs in, selects her company, and chooses her primary warehouse. She's in.

## Chapter 3 — A day in the warehouse, the WareFlow way

The heart of the landing page is the **Warehouse workflow** timeline. It shows Maya exactly how stock moves through SwiftHome, step by step, with each record building on the one before it.

### Step 01 — Purchase order

A supplier confirms a shipment of 100 laptop SKUs. Maya doesn't just hope they arrive — she creates a **purchase order** in WareFlow, listing the supplier, products, quantities, and destination warehouse.

The landing page is honest about what a PO does and doesn't do: *"A PO records demand and does not increase inventory."* It's an expectation, not stock.

### Step 02 — Receive and inspect

The truck arrives. Maya's receiving team opens **Receiving**, picks PO-1842, and records what actually showed up.

- 100 units expected
- 96 accepted after inspection
- 4 rejected — damaged cartons, recorded with a reason

Those 4 rejected units are moved to **quarantine**. They are real stock sitting in the building, but they are **not available for fulfillment**. The landing page's receiving mock shows exactly this: *PO-1842 · Awaiting inspection, GRN-2209 · Partial receipt, Pallet 18 · Ready for putaway.*

### Step 03 — Putaway and inventory

The 96 accepted units need a home. Maya's team runs **putaway**, assigning each pallet to a valid warehouse location (e.g., A-12-04, B-03-11).

Now SwiftHome's inventory tells the truth. The inventory view breaks every SKU into the states that match how a real warehouse works:

- **On hand** — physically in the building
- **Available** — ready to be promised to customers
- **Reserved** — set aside for an order
- **Picked** — pulled from the shelf
- **Quarantined** — held for inspection or returns

The landing page's inventory mock makes it concrete: *SKU-1042 at A-12-04 is Available; SKU-2210 at QC-HOLD is Quarantine; SKU-0881 at B-03-11 is On hand.*

### Step 04 — Pick, pack, dispatch

A customer orders 20 laptops. Maya's team creates a customer order and **reserves** 20 available units.

The landing page draws a critical distinction Maya's old process never did: **reservation is not a shipment.** The stock is still on the shelf — it's just spoken for.

A picker is assigned and confirms 20 picked. The reserved quantity moves to picked. Then the goods are **packed**. Packing is still not a deduction.

Finally, the order is **dispatched**. This is the physical stock deduction point — and WareFlow's dispatch is idempotent, so if the request is repeated, stock isn't deducted twice.

The customer receives the order. Maya confirms **delivery**, which records the delivery details — but does not deduct stock a second time.

At the end of the day, SwiftHome's numbers reconcile: 100 received, 96 accepted, 4 quarantined, 96 put away, 20 dispatched, **76 available** — exactly the scenario the landing page's workflow describes.


## Chapter 4 — Visibility: seeing what the team needs to act

Maya no longer calls people to ask where things are. The landing page's **Operational visibility** section shows her four views, each grounded in real WareFlow screens:

| Visibility view | What Maya sees |
|---|---|
| **Receiving records** | Purchase orders, received quantities, inspection outcomes, items awaiting putaway |
| **Inventory by SKU and location** | On hand, available, quarantined, reserved, picked — with movement history |
| **Order and shipment status** | Draft → reserved → picking → packing → dispatch → delivery |
| **Role-scoped workspaces** | Who can do what, limited to their company and assigned warehouses |

SwiftHome's warehouse staff see receiving, putaway, and picks. The procurement manager sees POs and suppliers. The auditor is read-only. Everyone works in the same platform, but only within the records they're authorized to touch.

## Chapter 5 — Growing without breaking

As SwiftHome adds a second warehouse and then a third, the team outgrows their first plan. The landing page's **Pricing** section shows the path:

- **Pilot — ₹999/month** — Core warehouse workflows, inventory and order tracking. For a first warehouse and a small team: 3 seats, 1 warehouse, 1,000 SKUs, 500 orders/month.
- **Team — ₹2,999/month** *(most used)* — Adds multi-warehouse operations. 10 seats, 3 warehouses, 10,000 SKUs, 5,000 orders/month. This is where SwiftHome lands.
- **Business — ₹6,999/month** — For higher volume, larger teams, more sites. 25 seats, 10 warehouses, 50,000 SKUs, 25,000 orders/month.

Plans are monthly, priced in INR before GST, and a 14-day trial is available once per company after activation. Checkout happens inside a signed-in company workspace — SwiftHome never leaves the platform to grow.

## Chapter 6 — The warehouse, under control

Six months later, SwiftHome runs three warehouses, ten thousand SKUs, and a team that trusts its numbers. Maya starts her morning not with phone calls, but with the dashboard: pending putaways, open orders, low-stock alerts, and supplier counts — all scoped to her active company and warehouse.

She didn't need a bigger warehouse. She needed a connected one.

The WareFlow landing page promised it in the hero, and the workflow delivered it:

> **Purchase order → Receive and inspect → Putaway and inventory → Pick, pack, dispatch.**

From the receiving dock to the delivery record, SwiftHome manages its warehouse on one platform — and finally knows exactly what arrived, where it is, and what has shipped.

---

*This story is told using the WareFlow landing page at `frontend/src/pages/LandingPage.jsx`. Product capabilities, workflow steps, pricing, and onboarding flow reflect the actual source code of the WMS F project.*

