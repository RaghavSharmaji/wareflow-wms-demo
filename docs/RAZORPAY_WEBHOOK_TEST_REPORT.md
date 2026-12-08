# Razorpay Webhook Intake Test Report

**Run date:** 2026-12-08 (Asia/Calcutta)
**Scope:** Test-mode webhook signature verification and event receipt deduplication. No Razorpay account or credentials were used.

## Replica-set integration runs

- `backend/test/razorpayWebhook.integration.test.js` — **3 passed** against a fresh, one-member MongoDB 9.0 replica set.
- The database was `wareflow_razorpay_webhook_test` on loopback port `27127`, using a new throwaway data directory and replica-set name `wareflowRazorpayWebhookTest`.
- Checks covered missing/invalid signatures, exact raw request bytes, malformed signed JSON, concurrent duplicate event deliveries, unique persisted event records, and unchanged trial subscription status and paid-through date.
- MongoDB was stopped after the run, port `27127` was confirmed closed, and only the fresh throwaway data directory was removed. Port `27018` and existing local database directories were not used.

On 2026-12-09 the billing integration suite was also run against another fresh replica set:

- `backend/test/billingCheckout.integration.test.js` — **5 passed**. It verifies server-priced Test Mode orders, checkout idempotency, callback signature verification without early activation, signed `payment.captured` activation, duplicate-event protection, and ignored/mismatched events.
- The Razorpay Orders API was mocked and event signatures were synthetic. No external Razorpay request, credential, charge, or production data was used. The replica-set directory was removed after shutdown.

## Behavior boundary

The endpoint stores verified event type, event ID, decision, provider order/payment IDs, and a payload hash; it does not retain the full payment payload. In Test Mode, only a signed `payment.captured` event that matches a stored tenant checkout order, exact amount, and currency activates one monthly subscription term. Signature verification of the browser callback alone never grants access. Duplicate events and repeated captures cannot extend access twice. Other, unknown, and mismatched events are recorded as ignored. Live mode and non-test key IDs are rejected by the checkout and webhook configuration guard.

Approved Test Mode catalog prices are monthly and before applicable GST: Pilot ₹999, Team ₹2,999, and Business ₹6,999. Tax calculation/invoicing and a real Dashboard-configured Test Mode checkout remain unverified; no credentials are stored in this repository.
