# WareFlow SaaS Launch Plan

This plan records the launch work still needed after the current local verification. It does not configure production services, change live data, or claim that deferred workflows are implemented.

## Current source findings

- Company registration creates a pending company and initial Company Admin, but email verification and email delivery are not configured.
- Team membership can add an existing account; it has no invitation delivery or acceptance flow.
- Accounts can change a known password while signed in; public password recovery is not implemented.
- `Company.subscriptionId` is only a reference field. There is no usable plan catalog, subscription lifecycle, payment provider, webhook verification, or entitlement enforcement.
- The API exposes `/api/health`, but there is no selected production host, domain, monitoring/alerting service, or deployment workflow in the repository.
- Database migration and registration index deployment are intentionally separated from app startup. No production migration or index deployment is part of this plan.
- The privacy and terms documents are drafts. Hosting region, retention, support, and incident response details are not yet approved.

## Delivery order

### 1. Account invitations and recovery

Build a shared, configurable email delivery service; add expiring single-use invitation and recovery tokens stored as hashes; make acceptance and reset operations atomic; avoid revealing whether an email belongs to an account; rate-limit public requests; audit invitation, acceptance, and password changes; and add disposable-database route tests for expiry, replay, membership scope, and denied cross-company use. Email verification should use the same delivery and token safeguards.

### 2. Plans, billing, and entitlements

Define plan names, prices, billing interval, trial and cancellation rules, taxes/currency, seat and warehouse limits, and what happens after payment failure. Then choose the payment provider and implement signed webhook handling, idempotent event processing, an auditable subscription state machine, and server-side entitlement checks. The client must not be the source of truth for access or limits.

### 3. Hosting, security, and monitoring

Select a hosting platform and region, public domain, TLS and DNS owner, deployment method, secret store, and separate staging/production environments. Add deployment health/readiness checks, structured logs with sensitive fields removed, error and uptime monitoring, alert ownership, and a rollback procedure. Recheck dependency advisories and define session/token protections before public access.

### 4. Backup and restore operations

Select the managed MongoDB service and backup method; define retention, encryption, access control, recovery point objective (maximum acceptable data loss), and recovery time objective (maximum acceptable downtime). Document who can restore, how to restore into an isolated environment, how to validate tenant/workflow records, and perform a timed restore drill before launch.

## Decisions needed to make production work concrete

| Area | Needed choice or operating target |
| --- | --- |
| Email | Delivery provider, verified sender/domain, and public app URL for links |
| Billing | Payment provider, launch market/currency, plan limits/prices, trial, cancellation, taxes, and failed-payment policy |
| Hosting | Provider, region, domain/DNS owner, staging and production environment plan |
| Monitoring | Error/uptime provider, alert destination, and responsible operator |
| Recovery | Managed database/backup approach, retention, recovery point objective, and recovery time objective |
| Legal and operations | Approval of terms/privacy drafts, data retention/deletion rules, support contact, and incident response owner |

## Release gates

1. Finish invitation, recovery, billing, and tenant entitlement tests against disposable databases and provider test modes.
2. Deploy to staging with fictional data; verify authorization, email links, payment webhooks, alerts, and rollback.
3. Complete a backup restore drill and record measured recovery time and data point.
4. Review security findings, legal text, monitoring ownership, and support procedures.
5. Treat any production migration, index deployment, DNS change, or payment activation as a separately reviewed operation against a named target. Do not point tests at production.
