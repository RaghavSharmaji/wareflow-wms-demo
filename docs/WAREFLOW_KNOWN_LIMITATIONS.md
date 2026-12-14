# WareFlow Known Limitations and Deferred Work

This list reflects the current repository source and the most recent verification. A feature that has not completed its stated database checks is not represented as launch-ready.

## Verification limitations

- Invitation, email verification, and password recovery were exercised through real API routes with Mailpit and persisted fixtures on a dedicated disposable MongoDB replica set. The test suite does not automate the corresponding browser UI clicks.
- Ten database-backed integration suites are opt-in and skipped by the default backend test command; see the test report for the separate disposable-replica-set results. The new procurement workflow suite verifies PO → receipt → inspection → putaway → customer order → pick/pack → dispatch/delivery through real routes, with persisted balance/history assertions, duplicate replay, and rollback checks.
- Account invitation, email verification, and password recovery have API integration coverage with Mailpit, but the corresponding pages and link clicks have not been automated in a browser.
- Frontend lint exits successfully but emits warnings about effects, hook dependencies, and an empty destructuring pattern. The frontend has no automated test script.
- The development package range is Node 18 or newer; current verification used Node 25.7.0. The project does not declare a supported MongoDB Server compatibility range. The current procurement workflow suite was exercised on MongoDB 9.0.4, which is test evidence for that version rather than a declared support policy.
- The backend README contains a prior npm-install advisory count (48 advisories, including critical/high); that historical count was not independently refreshed during this task. Dependencies were not changed. Recheck dependency advisories and plan upgrades before any public deployment.

## Product capabilities to treat as deferred or limited

- Stock transfers: no dedicated modern transfer route/service workflow was identified; do not demonstrate it as implemented.
- Customer returns: no returns route/model/workflow was identified.
- Subscription lifecycle and provisional server-side plan caps are implemented. Approved monthly base prices are ₹999/₹2,999/₹6,999 before applicable GST. Test Mode checkout and signed `payment.captured` event processing are implemented and tested against a disposable replica set with a mocked order API. A real Razorpay Dashboard Test Mode transaction has not been run; no test keys/webhook secret are committed. GST calculation/invoicing, annual billing, automatic renewals, billing notifications, live payments, and commercial subscription management remain out of scope.
- Email account flows now have local Mailpit-backed invitations, verification, and password recovery, verified through API/service integration tests on a disposable replica set. Browser UI automation and SES delivery are not configured.
- Support tickets and advanced analytics: not verified as working product modules.
- Report export: do not promise a downloadable/export workflow unless one is added and tested; the current reports are API-backed views. The Super Admin Global Reports navigation now explicitly says detailed platform-wide report exports are unavailable; its Overview remains the platform metrics page.
- Cycle count and reconciliation: no complete verified end-to-end workflow was established in this readiness pass.
- Legacy singular routes are retained for compatibility alongside newer route families. A route-by-route deprecation plan has not been completed.

## Security/operational risks to disclose

- JWTs are stored in browser localStorage. This is a known XSS token-exposure risk; moving to HttpOnly cookies needs a coordinated CSRF/session design, so it was not changed as part of this readiness pass.
- The app-level migration write-freeze coordinates app instances only. Direct MongoDB/Compass scripts and unrelated services require separate operational write controls.
- Index audit tooling is read-only and was not run against a database in this task. Required physical index state is therefore unverified. The deployment plan notes Mongoose index auto-creation must be reviewed before a controlled rollout.
- No demo seed script exists. Prepare fictional disposable-company records manually before evaluation.

## Staging/live-demo gate

Before a live workflow demo, start and health-check a disposable local replica set, run the two existing opt-in suites, and arrange dedicated integration coverage for PO/GRN, putaway, inventory idempotency, and modern outbound. Stop the demonstration if those transaction tests fail. Never use an Atlas or production URI to bypass the local setup.

