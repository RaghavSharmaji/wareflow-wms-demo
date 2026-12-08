# Razorpay Webhook Intake Test Report

**Run date:** 2026-12-08 (Asia/Calcutta)
**Scope:** Test-mode webhook signature verification and event receipt deduplication. No Razorpay account or credentials were used.

## Replica-set integration run

- `backend/test/razorpayWebhook.integration.test.js` — **3 passed** against a fresh, one-member MongoDB 9.0 replica set.
- The database was `wareflow_razorpay_webhook_test` on loopback port `27127`, using a new throwaway data directory and replica-set name `wareflowRazorpayWebhookTest`.
- Checks covered missing/invalid signatures, exact raw request bytes, malformed signed JSON, concurrent duplicate event deliveries, unique persisted event records, and unchanged trial subscription status and paid-through date.
- MongoDB was stopped after the run, port `27127` was confirmed closed, and only the fresh throwaway data directory was removed. Port `27018` and existing local database directories were not used.

## Behavior boundary

The endpoint stores verified event type, event ID, receipt status, and a payload hash. It does not store the full payment payload, initiate checkout, process payments, or change subscription access. Payment handling remains disabled until plan prices and intervals are approved and a separate event-processing design is implemented.
