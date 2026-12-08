# WareFlow Test and Quality Report

**Run date:** 2026-12-08 (Asia/Calcutta)
**Scope:** Current working tree, including browser smoke checks against a fresh, local disposable MongoDB replica set. No production connection or migration.

## Commands and results

| Check | Result | Details |
| --- | --- | --- |
| `backend: npm test -- --runInBand` | Passed | 14 suites passed, 4 suites skipped; 298 tests passed, 18 skipped, 316 total, 0 failed. |
| `frontend: npm run lint` | Passed with warnings | Exit code 0; no lint errors. Oxlint reports React effect/dependency warnings; the initial empty parameter destructure warning was corrected before the final run. |
| `frontend: npm run build` | Passed | Vite transformed 2,161 modules and produced a production bundle. |
| `git diff --check` | Passed | No whitespace errors. Git emitted line-ending conversion notices for existing edited files. |
| Frontend automated tests | Not configured | `frontend/package.json` has no test script and no frontend test directory was found. |
| Opt-in replica-set suites | Passed | Company registration (3), membership transactions (5), ticket fulfillment (8), and inventory reporting/dispatch replay (2): 18 tests passed against disposable local replica-set databases. |
| Browser smoke | Passed for inbound and outbound stock flow | After the scoped aggregation fix, Inventory and Reports agreed with saved inbound balances. Dispatch and delivery completed without deducting stock twice. Responsive and comprehensive role-denial checks remain incomplete; details below. |

## Test type and coverage

The 298 passed tests in the regular backend run are Jest unit, mocked service, API/Supertest, and script tests. These establish tested code paths under mocks; they are not all database integration tests. Four opt-in integration suites are skipped by the regular run; they were run separately against disposable local replica-set databases.

Four replica-set suites are opt-in during the regular backend test run. Separate runs against disposable local replica-set databases completed all four successfully:

- `backend/test/companyRegistration.integration.test.js` — three tests passed.
- `backend/test/membershipTransaction.integration.test.js` — five tests passed.
- `backend/test/ticketFulfillment.integration.test.js` — eight tests passed.
- `backend/test/inventoryReporting.integration.test.js` — two tests passed. Verifies 9 available, 1 quarantined, scoped report totals and expected inbound movements, plus one-time dispatch and delivery replay behavior.

During the ordinary test run, these four suites were skipped because the opt-in environment variables were not configured:

- `backend/test/membershipTransaction.integration.test.js` — five live replica-set tests, gated by `WAREFLOW_M3_TEST_URI` and a loopback-only `wareflow_phase3_m3_test` database.
- `backend/test/ticketFulfillment.integration.test.js` — eight live replica-set tests, gated by `WAREFLOW_TICKET_TEST_URI` and a loopback-only `wareflow_ticket_test` database.
- `backend/test/companyRegistration.integration.test.js` — three live replica-set tests, gated by `WAREFLOW_COMPANY_REGISTRATION_TEST_URI` and a loopback-only `wareflow_company_registration_test` database.
- `backend/test/inventoryReporting.integration.test.js` — two live replica-set tests, gated by `WAREFLOW_INVENTORY_REPORT_TEST_URI` and a loopback-only `wareflow_inventory_report_test` database.

There is no live replica-set integration suite for the complete modern PO/GRN/inspection/putaway transaction flow. The new live suite verifies persisted inventory/report aggregation and outbound dispatch/delivery idempotency, but it does not exercise the entire inbound workflow end to end through those services.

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

Desktop login, workspace navigation, role selectors, PO form/table, receipt form, inspection form, putaway, customer order, pick, pack, dispatch, and delivery were exercised. A mobile-sized viewport was not tested; dialogs/menus and all per-role allowed/denied API actions were not comprehensively exercised. Responsive and exhaustive permission coverage remain incomplete.

### Browser findings

- **Resolved:** Scoped inventory and report aggregates now match saved records after inbound receipt, inspection, and putaway. The outbound lifecycle also completed with one stock deduction.
- **Coverage gap:** Small-screen layout and comprehensive per-role allowed/denied action checks have not been completed.

For exact isolated replica-set setup and test commands, follow [Local MongoDB Replica-Set Setup](LOCAL_MONGODB_REPLICA_SET_SETUP.md). Do not set these variables to Atlas, production, or the normal application database.

