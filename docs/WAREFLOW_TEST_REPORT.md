# WareFlow Test and Quality Report

**Run date:** 2026-12-09 (Asia/Calcutta)
**Scope:** Current working tree, including local subscription checkout/webhook and complete procurement/outbound workflow integration checks against fresh disposable MongoDB replica sets. No production connection or migration.

## Commands and results

| Check | Result | Details |
| --- | --- | --- |
| `backend: npm test -- --runInBand --forceExit` | Passed | 18 suites passed, 10 opt-in suites skipped; 322 tests passed, 41 skipped, 363 total, 0 failed. |
| `frontend: npm run lint` | Passed with warnings | Exit code 0; no lint errors. Oxlint reports existing React effect/dependency warnings across Team, Products, Purchase Orders, Receiving, Super Admin Dashboard, and App. |
| `frontend: npm run build` | Passed | Vite transformed 2,178 modules and produced a production bundle. |
| `backend: npm test -- --runInBand test/roleActionMatrix.test.js test/tenantIsolation.test.js test/procurementPermissions.test.js` | Passed | 35 tests passed, including seven role/action cases and cross-company/unassigned-warehouse request-context denials. |
| Responsive Chromium harness (`node .tmp/wareflow_mobile_smoke.cjs`) | Passed | 320, 375, and 768 px checks for navigation, profile and notification menus, Inventory/Products tables, and the New Product dialog. Temporary harness and screenshots were removed. |
| `git diff --check` | Passed | No whitespace errors. Git emitted line-ending conversion notices for existing edited files. |
| Frontend automated tests | Not configured | `frontend/package.json` has no test script and no frontend test directory was found. |
| Opt-in replica-set suites | Passed separately | Company registration (3), membership transactions (5), ticket fulfillment (8), inventory reporting/dispatch replay (2), persisted authorization (2), account flows (3), subscription entitlements (7), webhook intake (3), billing checkout/event processing (5), and procurement/outbound lifecycle (3): 41 tests passed against disposable local replica-set databases. |
| Browser smoke | Passed for inbound/outbound and responsive viewports | Inventory and Reports agreed after inbound; dispatch and delivery deducted once. Mobile viewport checks at 320, 375, and 768 px passed after fixing header/popover overlap and dialog positioning; details below. |
| Role/action API matrix | Passed | Seven roles checked at the middleware level with mocked request contexts and again through real routes with persisted disposable-database records; details and coverage limits below. |

## Test type and coverage

The 322 passed tests in the regular backend run are Jest unit, mocked service, API/Supertest, and script tests. These establish tested code paths under mocks; they are not all database integration tests. Ten opt-in integration suites are skipped by the regular run; they were run separately against disposable local replica-set databases.

Ten replica-set suites are opt-in during the regular backend test run. Separate runs against disposable local replica-set databases completed all ten successfully:

- `backend/test/companyRegistration.integration.test.js` — three tests passed.
- `backend/test/membershipTransaction.integration.test.js` — five tests passed.
- `backend/test/ticketFulfillment.integration.test.js` — eight tests passed.
- `backend/test/inventoryReporting.integration.test.js` — two tests passed. Verifies 9 available, 1 quarantined, scoped report totals and expected inbound movements, plus one-time dispatch and delivery replay behavior.
- `backend/test/authorizationAccess.integration.test.js` — two tests passed against a separate disposable local replica set. Exercises persisted company memberships, seven role types, assigned/unassigned and cross-company warehouse access, legacy owner scoping, real Express routes, and verifies denied requests leave fixture records unchanged.
- `backend/test/accountActions.integration.test.js` — three tests passed with local Mailpit and persisted fictional account/invitation data.
- `backend/test/subscriptionEntitlements.integration.test.js` — seven tests passed for persisted plan limits, trial/grace/cancellation transitions, local month boundaries, and denied writes.
- `backend/test/razorpayWebhook.integration.test.js` — three tests passed for raw-byte signatures and deduplicated persisted event receipts.
- `backend/test/billingCheckout.integration.test.js` — five tests passed for server-priced Test Mode orders, idempotency, callback signature checks, captured-event activation, duplicate event handling, and ignored mismatched events. The Razorpay Orders API was mocked; no external payment request or charge was made.
- `backend/test/procurementWorkflow.integration.test.js` — three tests passed through real Express routes and persisted records. It verifies PO submit → receipt → inspection (9 accepted, 1 quarantined) → putaway → order → reserve/pick/pack → dispatch/delivery, matching inventory/report totals and movement history, duplicate request replay, and receipt/putaway rollback.

During the ordinary test run, these ten suites were skipped because their opt-in environment variables were not configured:

- `backend/test/membershipTransaction.integration.test.js` — five live replica-set tests, gated by `WAREFLOW_M3_TEST_URI` and a loopback-only `wareflow_phase3_m3_test` database.
- `backend/test/ticketFulfillment.integration.test.js` — eight live replica-set tests, gated by `WAREFLOW_TICKET_TEST_URI` and a loopback-only `wareflow_ticket_test` database.
- `backend/test/companyRegistration.integration.test.js` — three live replica-set tests, gated by `WAREFLOW_COMPANY_REGISTRATION_TEST_URI` and a loopback-only `wareflow_company_registration_test` database.
- `backend/test/inventoryReporting.integration.test.js` — two live replica-set tests, gated by `WAREFLOW_INVENTORY_REPORT_TEST_URI` and a loopback-only `wareflow_inventory_report_test` database.
- `backend/test/authorizationAccess.integration.test.js` — two live replica-set tests, gated by `WAREFLOW_AUTHORIZATION_TEST_URI` and a loopback-only `wareflow_authorization_test` database.
- `backend/test/accountActions.integration.test.js` — three live replica-set tests, gated by `WAREFLOW_ACCOUNT_ACTION_TEST_URI` and local Mailpit.
- `backend/test/subscriptionEntitlements.integration.test.js` — seven live replica-set tests, gated by `WAREFLOW_SUBSCRIPTION_TEST_URI`.
- `backend/test/razorpayWebhook.integration.test.js` — three live replica-set tests, gated by `WAREFLOW_RAZORPAY_WEBHOOK_TEST_URI`.
- `backend/test/billingCheckout.integration.test.js` — five live replica-set tests, gated by `WAREFLOW_BILLING_TEST_URI`.
- `backend/test/procurementWorkflow.integration.test.js` — three live replica-set tests, gated by `WAREFLOW_PROCUREMENT_WORKFLOW_TEST_URI` and a loopback-only database name containing `wareflow_procurement_workflow_test`.

The complete modern inbound and outbound workflow now has dedicated replica-set coverage. The suite uses fictional persisted company, warehouse, user, supplier, SKU, and customer records and calls real routes and transaction services. Separate browser work remains useful for account invitation, email verification, and password recovery pages; those links have been exercised through API integration flows, not browser clicks.

## Role/action authorization checks (2026-12-08)

`backend/test/roleActionMatrix.test.js` sends Supertest requests through the actual `requireCompanyPermission` and `requirePlatformRole` guards using fictional company and membership contexts:

| Role | Allowed action (HTTP result) | Denied action (HTTP result) |
| --- | --- | --- |
| Company Admin | Inventory adjustment (201) | Platform user administration (403) |
| Warehouse Manager | Inventory adjustment (201) | Purchase-order creation (403) |
| Inventory Manager | Inventory adjustment (201) | GRN receiving (403) |
| Procurement Manager | Purchase-order creation (201) | Inventory adjustment (403) |
| Warehouse Staff | GRN receiving (201) | Inventory adjustment (403) |
| Legacy Staff | Product creation in legacy owner scope (201) | Inventory adjustment (403) |
| Auditor | Inventory read (200) | Inventory adjustment (403) |

The middleware harness above still uses mocked company and membership rows. The new persisted integration suite adds a separate live-route check against saved users, memberships, companies, warehouses, items, and pallets:

| Role | Persisted allowed action | Denied action |
| --- | --- | --- |
| Company Admin | Inventory route (authorized; empty adjustment rejected by validation) | Platform administration (403) |
| Warehouse Manager | Inventory route (authorized; empty adjustment rejected by validation) | Purchase-order creation (403) |
| Inventory Manager | Inventory route (authorized; empty adjustment rejected by validation) | GRN receiving (403) |
| Procurement Manager | Purchase-order route (authorized; incomplete request rejected by validation) | Inventory adjustment (403) |
| Warehouse Staff | GRN route (authorized; incomplete request rejected by validation) | Inventory adjustment (403) |
| Auditor | Inventory read (200) | Inventory adjustment (403) |
| Legacy Staff | Product route (authorized; incomplete request rejected by validation) | Inventory adjustment (403) |

For each membership role, records in an assigned warehouse were visible and the foreign company's SKU was absent. Non-admin roles were denied when selecting an unassigned warehouse; Company Admin could select the other warehouse inside its own company. A foreign warehouse ID returned a denial (403 for assigned-role checks, 404 for Company Admin's company-bound lookup), and selecting another company returned 403 `COMPANY_MEMBERSHIP_REQUIRED`. Legacy Staff saw its own un-migrated owner data and did not see company-owned data. Fixture snapshots confirmed denied actions and scope selections made no changes to pallets, items, memberships, purchase orders, receipts, or inventory operations.

These checks cover representative persisted routes and boundaries. They do not attempt every endpoint or a complete inbound procurement workflow.

## Responsive browser checks (2026-12-08)

Used current frontend code in Chromium at 320×900, 375×900, and 768×900 CSS pixels. The browser received fictional API responses from a temporary local in-memory server; no account, company, or inventory records were persisted.

- At every width, the hamburger navigation, profile menu, and notifications popover opened within the viewport. The first pass exposed overlapping header controls at 320/375 px and an off-screen notifications popover; both were corrected in `frontend/src/App.css`.
- Inventory table content measured about 950 px wide and Products table content about 764 px wide. Both were inside horizontal-scroll containers; the document itself did not overflow the viewport at any tested width.
- The New Product dialog stayed within the viewport at all three widths, its Save Product button was reachable, and the dialog content could scroll. The initial pass found it positioned below the viewport on narrow screens because its parent page animation transformed the fixed-position context; the page entrance animation now uses opacity only.
- No browser JavaScript errors were recorded in the final pass. This was a visual/responsive smoke check with fictional API fixtures, not a full operational API session.

## Machine facts observed

- Node.js: `v25.7.0`; npm: `11.10.1`.
- MongoDB Server 9.0.4 was used for the disposable local replica-set integration and browser test databases. `mongosh` was not available on PATH.
- The follow-up browser smoke used a fresh disposable replica-set database in the repository's temporary test-data directory and loopback ports only. No production URI or customer data was used. The API and frontend services were stopped; the MongoDB process stopped before report finalization and its disposable files were removed.
- The test-specific MongoDB URI variables were absent.

## Browser smoke results (2026-12-08)

The browser smoke test used fictional accounts and data in `wareflow_browser_smoke` on a separate loopback replica set (`127.0.0.1:27018`, replica set `wareflowTest`). The existing frontend was served at `localhost:5173` and the API at `127.0.0.1:5000`. No production service or customer information was accessed.

### Roles and scope

Signed in as Company Admin, Warehouse Manager, Inventory Manager, Procurement Manager, Warehouse Staff, legacy Staff, and Auditor. The workspace menu showed Team only to Company Admin; the other role-specific navigation differences matched the configured roles. Auditor had read-only Purchase Orders with no create control. Procurement Manager could create and submit a PO. The company selector exposed only Fictional Smoke Supply for Company A users; the other tenant was not listed. Company Admin could select the two Company A warehouses; each other tested role was limited to its assigned Smoke Central Warehouse. This verifies the visible selectors and navigation for the tested accounts, not every API denial path or every control in every role.

### Initial inbound finding

- Created and submitted fictional PO `PO-20261208-2A13CBE2` for 10 Smoke Widgets.
- Received 10 units as `GRN-20261208-E2D202A1`.
- Inspected: accepted 9, rejected 1, with 1 damaged and quarantined.
- Put away the 9 accepted units to `SMK-STORAGE-01`; UI confirmed the putaway.
- Saved pallet records had 9 stored/available units and 1 quarantined unit, but Inventory and Reports showed zero. The `/api/inventory` and `/api/reports/summary` aggregates applied tenant IDs as strings, while MongoDB stored those fields as ObjectIds; aggregate pipelines do not cast values like ordinary Mongoose queries do.

### Follow-up verification after the fix

- `backend/middleware/ownershipPlugin.js` now casts tenant and warehouse scope values to the schema's ObjectId type before adding aggregate matches. Focused regression checks verify scoped IDs are ObjectIds.
- Repeated inbound flow with fictional PO `PO-20261208-288870BF` and GRN `GRN-20261208-8C5EF7A7`: receive 10, inspect 9 accepted and 1 rejected/damaged, then put away 9. Saved records and Inventory UI agreed at **9 available, 10 on-hand, 1 quarantined**. Reports showed received 10, quarantined 1, rejected 1, damaged 1. Movement history showed receipt 10, quarantine 1, putaway 9, and stock-in 9.
- Continued outbound with fictional order `SO-6B17C712DDD4C99B441F70C0`, quantity 4. After dispatch, Inventory showed 5 available, 6 on-hand, and 1 quarantined; Reports showed shipped 4 once. Delivery confirmed no second deduction. After delivery the balances remained 5 available, 6 on-hand, and 1 quarantined.
- The new live integration test replays dispatch and delivery and confirms only one dispatch movement is recorded, with on-hand moving from 9 to 5 once.

### Responsive layout and UI controls

Desktop login, workspace navigation, role selectors, PO form/table, receipt form, inspection form, putaway, customer order, pick, pack, dispatch, and delivery were exercised in the prior smoke. The separate responsive pass covered navigation, profile/notification menus, Inventory and Products tables, and the product dialog at 320, 375, and 768 px. The role matrix covered representative actions per role; it is not exhaustive across every endpoint.

### Browser findings

- **Resolved:** Scoped inventory and report aggregates now match saved records after inbound receipt, inspection, and putaway. The outbound lifecycle also completed with one stock deduction.
- **Coverage gap:** Authorization checks were middleware-level with fake/mocked tenant records, not live database-backed API calls for every role and endpoint. The full inbound workflow is also not covered by one live replica-set integration suite.

For exact isolated replica-set setup and test commands, follow [Local MongoDB Replica-Set Setup](LOCAL_MONGODB_REPLICA_SET_SETUP.md). Do not set these variables to Atlas, production, or the normal application database.

## Account email-flow verification (2026-12-08)

- Added invitation, email verification, and password recovery flows using local Mailpit only. One-use random tokens are stored as SHA-256 hashes; verification links expire in 24 hours, password recovery links in 30 minutes, and invitations in 7 days. Expired invitations/recovery links are rejected, and replayed accepted/reset/verification tokens are rejected.
- Public recovery and verification requests return generic responses and are throttled by hashed IP/email keys. Reset increments `authVersion`, invalidating older sessions. Membership is created only within the invitation acceptance transaction; invitation and account actions are audited.
- Mailpit v1.34.0 was downloaded from its official release archive and its Windows x64 archive SHA-256 was checked against the published checksum. It is running locally on loopback ports 8025/1025; the project helper binds loopback and configures a local database/message size cap. The fictional mailbox was cleared after test completion.
- `npm run test:account-actions` against disposable loopback database `wareflow_account_flow_test` on replica set `wareflowAccountFlowTest` and Mailpit: **3 passed**. The suite verifies signup/verification, non-enumerating recovery, expired and replayed links, session invalidation, tenant-scoped invitation assignment, and membership activation only on acceptance.
- `npm test -- --runInBand`: **310 passed, 23 skipped, 0 failed**. Opt-in suites remain skipped by this command when their dedicated URI is unset.
- Frontend `npm run lint`: passed with existing React state/effect and hook dependency warnings. `npm run build`: passed. `git diff --check`: passed.
- The disposable database process was stopped and port 27019 is closed. The existing WareFlow browser-smoke MongoDB process/data on port 27018 was identified and left untouched. No production services or real customer accounts were used.

## Account email-flow repeat pass (2026-12-08)

- Before the pass, Mailpit was confirmed running from the project-local `.local-dev/mailpit/mailpit.exe` with its HTTP and SMTP listeners bound to `127.0.0.1:8025` and `127.0.0.1:1025`. The inbox returned HTTP 200 and was empty.
- Started a fresh one-member replica set on `127.0.0.1:27019`, using a new empty directory `.local-dev/mongodb/account-flow-checkpoint-pass`. The suite's allowlist limited writes to `wareflow_account_flow_test` on replica set `wareflowAccountFlowTest`.
- First repeat exposed a test-fixture race where Mailpit could return the prior expired reset email when two messages shared a subject. Updated the suite to clear only its local fictional inbox before new same-subject requests and at suite start/end.
- Rerun: `npm run test:account-actions` — **3 passed**. It captured and followed verification, password-reset, and invitation links against the real Express app and disposable MongoDB; it checked the password-reset and invite expirations, one-use/replay rejection, generic recovery responses, session invalidation, assigned warehouse membership, and that membership was created only after invitation acceptance.
- The suite dropped its guarded test database. MongoDB process 25544 was stopped and port 27019 closed. Mailpit remains running and its inbox was cleared. Port 27018 and its existing WareFlow smoke database were left untouched.
- This was an API/service integration pass using real links and persisted fixtures. It did not automate clicking the links in a browser UI. No AWS resources, SES, production data, or Razorpay credentials were used.

## Account-flow cleanup-change retry (2026-12-08)

- Reviewed the 1025/8025 bind conflict before stopping anything. At inspection time no process was listening on 1025, 8025, 27018, or 27019, and no process owner could be identified. Nothing was stopped. The separate WareFlow MongoDB service on port 27018 was left untouched.
- Retried with Mailpit HTTP/SMTP on loopback ports 18025/11025 and a newly created replica-set data directory on loopback port 27019. The Mailpit inbox used its own temporary database; the MongoDB URI was allowlisted to `wareflow_account_flow_test` on `wareflowAccountFlowTest`.
- Final retry after the fixture-cleanup change: `test/accountActions.integration.test.js` — **3 passed**. Verification, password recovery, and team invitation messages and links were captured and exercised through the app routes. The helper deleted only messages addressed to its three fictional fixture recipients.
- This final run verifies the latest selective Mailpit cleanup change. It did not automate the corresponding browser UI clicks. No real email, customer data, payment provider, or cloud resource was used.

## Non-payable subscription and entitlement checks (2026-12-08)

- At this 2026-12-08 checkpoint, the `pilot`, `team`, and `business` catalog was non-payable, with a 14-day trial, 7-day trial/renewal grace, read-only transitions, paid-through cancellation behavior, and no automatic deletion. The subsequent 2026-12-09 section records the approved prices and Test Mode checkout implementation.
- Server-side limits count active memberships (not pending invitations or inactive members), active warehouses, non-archived SKUs, and non-cancelled orders created in the company-local calendar month. Usage checks are performed in database transactions that serialize cap-limited creates/restores for the company. Company timezone is frozen for the current usage period and takes effect on the next period; default is `Asia/Kolkata`.
- Backend full unit suite: **316 passed, 30 skipped, 0 failed** (`node node_modules/jest/bin/jest.js --runInBand --forceExit`). The skips are opt-in MongoDB suites that were not part of this run.
- Subscription entitlement integration suite on a fresh disposable replica set: **7 passed**. It verifies trial/past-due grace and read-only transition, cancellation after paid-through, seat and warehouse limits, archived SKU exclusion, cancelled order exclusion, exact company-local month boundaries, and timezone changes that preserve contiguous periods.
- Real Express requests at the warehouse, SKU, and monthly-order caps were denied with `SUBSCRIPTION_LIMIT_REACHED`; before/after persisted record counts and the company usage-lock revision were identical.
- The disposable replica set and data directory were stopped and removed. Port 27018 was not used. `git diff --check`: passed. Production deployment, unique index rollout, billing, Razorpay, SES, and AWS provisioning remain out of scope.

## Account-flow cleanup verification (2026-12-08)

- `backend/test/accountActions.integration.test.js` — **3 passed** against a fresh one-member replica set using `wareflow_account_flow_test` on `127.0.0.1:27128` and `wareflowAccountFlowTest`.
- The pass verified that suite cleanup removes only Mailpit messages addressed to its three fictional fixture accounts, including cleanup before same-subject recovery/invitation requests and after the suite. Verification, password-recovery, and invitation links completed successfully.
- Used a fresh local Mailpit database on `127.0.0.1:18025` (SMTP `11025`). MongoDB and Mailpit were stopped, their fresh temporary data directories removed, and all three test ports were confirmed closed. Port 27018 and existing local database directories were untouched.
- No real email, payment credentials, charges, customer data, AWS resource, or production service was used.

## Complete procurement and outbound workflow (2026-12-09)

- `backend/test/procurementWorkflow.integration.test.js` — **3 passed** against a fresh one-member MongoDB 9.0.4 replica set on loopback port 27134. The URI was restricted to `wareflow_procurement_workflow_test`; fixtures were fictional and persisted only in that disposable database.
- The first run exposed that `/api/inventory/movements` projected movement type and quantity but omitted saved before/after balance fields. The Inventory movement and Reports summary projections now include stock, on-hand, and quarantined before/after values.
- The passing flow created/submitted a PO for 10, received 10, inspected 9 accepted and 1 damaged/quarantined, and put away 9. Saved pallets, `/api/inventory`, `/api/reports/summary`, and movement history agreed at **9 available, 10 on-hand, 1 quarantined** with receipt, quarantine, putaway, and stock-in movements.
- The test continued with a fictional order for 4 units through reservation, pick, pack, dispatch, and delivery. Concurrent duplicate dispatch and replayed delivery created one dispatch movement only; final records and reports agreed at **5 available, 6 on-hand, 1 quarantined**, shipped quantity 4.
- Concurrent receipt replay and putaway replay did not create duplicate receipts, pallets, or putaways. Injected receipt and putaway write failures returned errors and left purchase order, receipt, pallet, location, and inventory data unchanged. The error-handler console output for the two injected failures is expected test evidence.
- `npm test -- --runInBand --forceExit`: **322 passed, 41 skipped, 0 failed**. The three workflow tests are opt-in and were run separately as above. Their dedicated URI was unset during the full-suite run.
- MongoDB was stopped; port 27134 was confirmed closed; the disposable database and temporary logs were removed. No browser interaction was performed in this pass. Existing browser smoke coverage records inbound/outbound and responsive checks; account invitation, verification, and recovery UI clicks remain unverified.

## Approved monthly prices and Test Mode billing flow (2026-12-09)

- Approved base prices are monthly and before applicable GST: Pilot ₹999, Team ₹2,999, Business ₹6,999. The 14-day company trial remains separate; no annual interval or discount is offered.
- The server catalog is the only source of order amounts (paise). Company Admins can request a checkout order using an idempotency key. Checkout is available only when `RAZORPAY_MODE=test`, the key ID begins `rzp_test_`, and local Test Mode API credentials are configured. Live mode/key IDs are rejected.
- The checkout callback signature is verified but does not grant access. A raw-body signed `payment.captured` webhook grants one monthly term only if the stored order belongs to the tenant and the captured amount/currency match. Event ID deduplication and order capture happen in one MongoDB transaction. Authorized, mismatched, and unknown-order events do not grant access. Duplicate events do not extend paid-through twice.
- `backend/test/billingCheckout.integration.test.js` — **5 passed** on a fresh disposable replica set. The Razorpay Orders API was mocked; webhook signatures were synthetic and local. No Razorpay account, external provider request, real credential, charge, or production data was used.
- Reran all five billing integration tests after the UTC billing-month helper change against a fresh `wareflowBillingTest` replica set on `127.0.0.1:27129`; **5 passed**. The Razorpay Orders API remained mocked and no provider credentials or real payment were used. The disposable process was stopped and its data directory removed.
- `backend/test/razorpayWebhook.integration.test.js` — **3 passed** on a separate fresh disposable replica set.
- Test Mode checkout UI is shown only to Company Admins. It presents prices as “plus applicable GST”; tax calculation and invoicing are not implemented. No test credentials are stored in the repository. A real Razorpay Dashboard Test Mode checkout/webhook verification still requires private test credentials and endpoint setup.
- The temporary databases were stopped and removed. Ports 27129 and 27130 are closed; port 27018 and existing local development data were not used.

