# WareFlow SaaS Launch Plan

This plan records the launch work still needed after the current local verification. The active development path is zero-cost and local: keep MongoDB, use existing fictional data for manual development, and use separate disposable local databases for integration tests. Do not configure AWS, Atlas, paid databases, or production services. See [SaaS sandbox decisions](SAAS_SANDBOX_DECISIONS.md) for the test-provider direction and provisional billing rules.

## Current source findings

- Company and standalone account registration now issue email-verification links; local delivery uses Mailpit only. The verification, recovery, and invitation routes passed a disposable replica-set integration run.
- Team invitations now use company-scoped, hashed one-use links; membership is activated only after acceptance. Pending invitations can be listed/revoked by a Company Admin.
- Public password recovery now issues short-lived hashed links, uses generic request responses and throttles requests. Successful recovery increments the session version.
- `Company.subscriptionId` points to a subscription record with a provisional lifecycle and server-enforced usage caps. Monthly INR base prices are approved (Pilot ₹999, Team ₹2,999, Business ₹6,999, before applicable GST). Test Mode checkout and signed captured-payment processing are implemented; production payment setup, tax/invoicing, and commercial subscription management remain out of scope.
- The API exposes `/api/health`, but there is no selected production host, domain, monitoring/alerting service, or deployment workflow in the repository.
- Database migration and registration index deployment are intentionally separated from app startup. No production migration or index deployment is part of this plan.
- Before any production rollout of subscriptions, audit existing indexes and separately deploy the unique subscription-per-company index. No production index change is included in this implementation.
- The privacy and terms documents are drafts. Hosting region, retention, support, and incident response details are not yet approved.

## Delivery order

### 1. Account invitations and recovery

Implemented the local Mailpit adapter, one-use hashed invitation/verification/recovery tokens, generic public responses, throttling, transactional membership acceptance/password reset, session-version invalidation, audit events, and Team/sign-in UI. The fictional-account integration pass verified captured links, expiry/replay behavior, persisted memberships, and recovery/session behavior on a dedicated replica set. Browser UI automation and SES evaluation remain deferred.

### 2. Plans, billing, and entitlements

The subscription lifecycle and server-side usage caps are implemented provisionally; see the sandbox decisions document. Monthly INR base prices are approved, with no annual option. Razorpay Test Mode checkout creates orders from the server catalog; client callbacks are verified without activating access. A signed, deduplicated `payment.captured` webhook activates a month only when the event matches a stored order and amount. Checkout remains disabled until local Test Mode credentials are configured. GST calculation/invoicing, live payments, automatic renewals, and commercial subscription management remain out of scope. The client must not be the source of truth for access or limits.

### 3. Hosting, security, and monitoring

Continue local development without cloud resources or paid database services. Use Mailpit locally for invitation, verification, and recovery email. Use mocked Razorpay integration flows; checkout remains disabled unless private Razorpay Test Mode credentials are configured locally. Never use Live credentials. Before any deployment, identify a free hosting setup that meets the app's needs and verify its current terms, limits, privacy, and costs; deploy only fictional data with secrets outside Git. The AWS/Atlas staging proposal is deferred and unprovisioned. The ₹35,000/month ceiling and recovery values are planning history only, not authorization to spend. Recheck dependency advisories and define session/token protections before public access.

### 4. Backup and restore operations

For local development, keep manual development data separate from disposable integration-test databases. Use the guarded test setup in [Local MongoDB Replica-Set Setup](LOCAL_MONGODB_REPLICA_SET_SETUP.md); never point test variables to the normal development database. Cloud backup targets (7-day PITR, hourly snapshots retained at least 7 days, daily snapshots retained 35 days, and the proposed RPO/RTO) belong only to the deferred AWS/Atlas proposal. They are not configured or a reason to provision paid services now.

Review the [Staging and Operations Proposal](STAGING_OPERATIONS_PROPOSAL.md) as deferred planning material only. Current direction is local zero-cost development; no cloud resources or paid database services are authorized or provisioned.

## Decisions needed to make production work concrete

| Area | Needed choice or operating target |
| --- | --- |
| Email | Provider direction selected: local Mailpit, then evaluate SES in Mumbai. Still needed: verified sender/domain and public app URL for links |
| Billing | Razorpay Test Mode only. Approved monthly base prices: Pilot ₹999, Team ₹2,999, Business ₹6,999, before applicable GST. Still needed: tax/invoicing, refund/proration terms, and final commercial policy |
| Hosting | Local development is the active path. AWS/Atlas staging is deferred. If deployment becomes necessary, first assess a free hosting setup against current provider terms, limits, technical needs, and costs. |
| Monitoring | No cloud monitoring is configured. Choose an alert service and responders only as part of a future deployment plan. |
| Recovery | Keep disposable integration databases separate from manual development data. Cloud backup targets remain deferred planning notes and are not configured. |
| Legal and operations | Approval of terms/privacy drafts, data retention/deletion rules, support contact, and incident response owner |

## Release gates

1. Finish invitation, recovery, billing, and tenant entitlement tests against disposable databases and provider test modes.
2. Deploy to staging with fictional data; verify authorization, email links, payment webhooks, alerts, and rollback.
3. Complete a backup restore drill and record measured recovery time and data point.
4. Review security findings, legal text, monitoring ownership, and support procedures.
5. Treat any production migration, index deployment, DNS change, or payment activation as a separately reviewed operation against a named target. Do not point tests at production.
