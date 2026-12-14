# WareFlow SaaS Sandbox Decisions

**Status:** Local zero-cost development is the current path. India-first pilot provider direction and monthly INR base prices are approved for Test Mode checkout only. This does not approve production payments, tax calculation/invoicing, legal terms, or cloud resources. Plan limits and lifecycle rules remain provisional.

## Provider choices

| Capability | Choice | Scope |
| --- | --- | --- |
| Local email during development | Mailpit, installed for local use | Capture invitation, verification, and recovery messages in a local inbox; deliver to no real recipients. |
| Later email evaluation | Amazon SES in Mumbai (`ap-south-1`) | Evaluate only after local flows work. The SES sandbox permits only verified recipients (or its mailbox simulator), up to 200 messages per 24 hours and 1 message per second. This is not suitable for arbitrary pilot invitations. |
| Payments | Razorpay Test Mode | Use simulated transactions and test webhooks only. Test and Live modes use separate keys; do not add Live keys or enable real payments in this project step. |
| Hosting | Local development; no deployment selected | Keep MongoDB local. AWS/Atlas staging is deferred and unprovisioned. Before deployment, evaluate a free hosting option against current terms, limits, technical needs, and costs. |

References: [SES Mumbai endpoint and regional details](https://docs.aws.amazon.com/general/latest/gr/ses.html), [SES sandbox limits](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html), [Razorpay Test and Live modes](https://d6xcmfyh68wv8.cloudfront.net/docs/payments/dashboard/test-live-modes/), [Razorpay webhook testing and signatures](https://razorpay.com/docs/webhooks/validate-test/).

## Approved prices and provisional billing behavior

The company owner approved monthly-only prices before applicable GST for the India-first pilot:

| Plan | Monthly base price | Draft limits |
| --- | ---: | --- |
| Pilot | ₹999 | 3 seats, 1 warehouse, 1,000 active SKUs, 500 orders/month |
| Team | ₹2,999 | 10 seats, 3 warehouses, 10,000 active SKUs, 5,000 orders/month |
| Business | ₹6,999 | 25 seats, 10 warehouses, 50,000 active SKUs, 25,000 orders/month |

All plans are monthly. There is no annual interval or discount. The 14-day trial is separate from paid Pilot. Checkout is implemented for Test Mode only and remains unavailable until explicit `rzp_test_` credentials are configured locally. The shown Test Mode amount is the approved base price; GST calculation and invoicing are not implemented.

- Offer one 14-day trial per company, with no payment method required to start it. Starting another trial for the same company is not allowed.
- Keep the approved INR monthly base prices in the server-side catalog; never trust an amount supplied by the browser. Do not add annual pricing or discounts without a separate decision.
- On trial expiry without a paid subscription, allow a 7-day grace period. After that, keep company data readable/exportable but block operational writes until a valid subscription is restored. Never delete company data automatically for a payment state change.
- When paid-through expires without another captured monthly payment, move the subscription to `past_due` for 7 days, then to read-only/exportable access. Automated renewals and billing notifications are not implemented. Restore write access only after a verified captured-payment event.
- Cancellation stops the next renewal; paid access remains through the already-paid period. Afterwards, retain read-only/export access for 30 days, then require an explicit, reviewed data-retention/deletion policy. Never delete automatically under this provisional rule.
- Process provider events only after signature verification, deduplicate by provider event ID, and make state transitions idempotent. The browser must never grant entitlements based on its own payment result.
- Use INR as the pilot billing currency. The approved amounts are before applicable GST; tax rate/place-of-supply handling, invoices, refunds, proration, grace-period messaging, and retention/deletion terms need business and legal review before commercial launch.

## Proposed entitlements for test fixtures

The values below are a working test matrix, not approved offers or customer promises. Keep them server-side and versioned; enforce every limit in the API, not only in the frontend.

| Draft tier | Seats | Warehouses | Active SKUs | Orders per month |
| --- | ---: | ---: | ---: | ---: |
| Pilot | 3 | 1 | 1,000 | 500 |
| Team | 10 | 3 | 10,000 | 5,000 |
| Business | 25 | 10 | 50,000 | 25,000 |

The subscription limits apply server-side. The agreed usage rules are:

- **Seats:** Count accepted, active company memberships, including Company Admins. Pending invitations and inactive memberships do not count; a seat is checked when an invitation is accepted or a membership is activated.
- **SKUs:** Count catalog items that are not archived. Archiving hides a SKU from the active catalog and frees its slot; restoring it checks the cap again.
- **Orders:** Count every non-cancelled order created in the current monthly period, including drafts. Cancelled orders do not count.
- **Monthly reset:** Use the company’s IANA timezone, defaulting to `Asia/Kolkata`. Freeze the timezone for the open period so a settings change cannot move its boundary; apply the updated timezone at the next period boundary. If a timezone change makes the next local month boundary differ from the prior one, the transition period runs contiguously from the prior end to the first applicable new-zone month boundary, with no gap or overlap.

When a limit is reached, block creating or restoring the resource that exceeds it and return a clear upgrade/contact response. Existing warehouse records and operational data are retained if a subscription becomes read-only.

## Safe implementation sequence

1. **Completed:** Build and verify invitation, email-verification, and password-recovery flows using fictional users, the local inbox catcher, and a disposable replica-set database. See [WareFlow Test Report](WAREFLOW_TEST_REPORT.md).
2. **Implemented provisionally:** Enforce the trial, grace, cancellation, and usage limits server-side. Approved monthly plan prices are recorded in the billing catalog.
3. **Implemented for Test Mode:** Company Admin checkout creates a server-priced INR order; checkout responses are signature-verified but do not activate access. A signed, deduplicated `payment.captured` webhook activates one month only when its order, amount, and currency match the stored order. Local replica-set tests mock the Razorpay Orders API and use synthetic signed events; they do not prove a Dashboard-configured Razorpay Test Mode transaction. Checkout remains disabled unless private `rzp_test_` API keys and a Test Mode webhook secret are configured locally. Never commit secrets or use Live keys or real charges.
4. Evaluate SES in Mumbai separately after the local email adapter works; keep test recipients controlled until delivery settings and account access are reviewed.
5. Continue using existing fictional data for manual local development and separate disposable databases for integration tests. Before any deployment, verify the chosen free host's current terms and limits, keep secrets out of Git, and deploy fictional data only. The AWS/Atlas staging proposal is deferred; do not provision it.

## Explicitly not approved

- Production Razorpay keys, real charges/refunds, live webhooks, or payment activation.
- SES production access or real customer email campaigns.
- AWS account changes, paid resources, DNS/domain changes, deployment, or production data migration.
- Tax calculation/invoicing behavior, annual pricing/discounts, legal terms, retention period, or deletion schedule.
