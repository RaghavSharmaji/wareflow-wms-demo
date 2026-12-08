# WareFlow SaaS Sandbox Decisions

**Status:** planning proposal for an India-first pilot. These choices do not enable production email, charge customers, or create cloud resources. Plan limits and lifecycle rules are provisional product decisions; prices, taxes, legal terms, and commercial launch approval remain open.

## Provider choices

| Capability | Choice | Scope |
| --- | --- | --- |
| Local email during development | Mailpit, installed for local use | Capture invitation, verification, and recovery messages in a local inbox; deliver to no real recipients. |
| Later email evaluation | Amazon SES in Mumbai (`ap-south-1`) | Evaluate only after local flows work. The SES sandbox permits only verified recipients (or its mailbox simulator), up to 200 messages per 24 hours and 1 message per second. This is not suitable for arbitrary pilot invitations. |
| Payments | Razorpay Test Mode | Use simulated transactions and test webhooks only. Test and Live modes use separate keys; do not add Live keys or enable real payments in this project step. |
| Hosting target | AWS Mumbai (`ap-south-1`) | Planning target only. No account, service, network, database, or other cloud resource is created by this decision. |

References: [SES Mumbai endpoint and regional details](https://docs.aws.amazon.com/general/latest/gr/ses.html), [SES sandbox limits](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html), [Razorpay Test and Live modes](https://d6xcmfyh68wv8.cloudfront.net/docs/payments/dashboard/test-live-modes/), [Razorpay webhook testing and signatures](https://razorpay.com/docs/webhooks/validate-test/).

## Provisional billing behavior

These rules are for designing and testing the subscription state machine. The API currently exposes only non-payable subscription status, usage, and scheduled cancellation. No customer-facing price is set, no plan checkout or self-service tier change is available, and verified payment activation is not implemented.

- Offer one 14-day trial per company, with no payment method required to start it. Starting another trial for the same company is not allowed.
- Keep plan prices unset until the business owner approves the INR price, billing interval, tax display/invoicing rules, and applicable commercial terms. Do not create or present payable checkout amounts while prices are unset.
- On trial expiry without a paid subscription, allow a 7-day grace period. After that, keep company data readable/exportable but block operational writes until a valid subscription is restored. Never delete company data automatically for a payment state change.
- On a failed renewal, mark the subscription `past_due`, notify the Company Admin, and allow 7 days to resolve it. Then apply the same read-only/exportable access. Restore write access only after a verified successful payment event.
- Cancellation stops the next renewal; paid access remains through the already-paid period. Afterwards, retain read-only/export access for 30 days, then require an explicit, reviewed data-retention/deletion policy. Never delete automatically under this provisional rule.
- Process provider events only after signature verification, deduplicate by provider event ID, and make state transitions idempotent. The browser must never grant entitlements based on its own payment result.
- Use INR as the pilot billing currency target. Taxes, refunds, proration, invoices, grace-period messaging, and retention/deletion terms need business and legal review before a commercial launch.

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
2. **Implemented provisionally:** Use non-payable plan fixtures, a 14-day company trial, 7-day trial/renewal grace, cancellation at paid-through, and read-only retention behavior. Seat, warehouse, active-SKU, and company-local monthly order caps are enforced server-side. No checkout, payment amount, or customer payment activation exists yet.
3. **Webhook intake completed separately:** verify signatures on raw request bytes and deduplicate by Razorpay event ID; the receiver records metadata only and does not activate access. After INR prices and billing intervals are explicitly approved, add Razorpay Test Mode checkout and process signed test events into the subscription state machine. Test success, failure, duplicate, replay, invalid signature, and delayed/out-of-order events. Keep checkout disabled and do not use Live credentials until then.
4. Evaluate SES in Mumbai separately after the local email adapter works; keep test recipients controlled until delivery settings and account access are reviewed.
5. Prepare staging, monitoring, backup, and restore plans without provisioning or deploying resources until the launch operator approves a concrete deployment plan.

## Explicitly not approved

- Production Razorpay keys, real charges/refunds, live webhooks, or payment activation.
- SES production access or real customer email campaigns.
- AWS account changes, paid resources, DNS/domain changes, deployment, or production data migration.
- Final pricing, tax/invoicing behavior, legal terms, retention period, or deletion schedule.
