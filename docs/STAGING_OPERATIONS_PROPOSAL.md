# WareFlow Staging and Operations Proposal

**Status: deferred; do not provision.** The current operating decision is zero-cost local development. Keep MongoDB local, use the existing fictional development data, and use separate disposable local databases for integration tests. AWS and Atlas are not active hosting or database choices. The ₹35,000/month ceiling and backup/recovery values below are historical planning approvals only; they do not authorize spending or resource creation. This document creates no cloud resources, domains, DNS records, subscriptions, credentials, or deployments.

Revisit this proposal only after comparing current free hosting terms against WareFlow's technical and operational needs. Confirm all provider limits, likely charges, data residency, backup capability, and exit paths before relying on a free tier. Until then, continue locally. Use local Mailpit for account email and mocked Razorpay flows; checkout remains disabled without private Razorpay Test Mode credentials. Never use live payment credentials or real customer data for development or a future staging rehearsal.

## Proposed choices

| Area | Proposed baseline | Approval still needed |
| --- | --- | --- |
| Database | MongoDB Atlas dedicated replica set on AWS Mumbai (`ap-south-1`), initially M10+ for the staging rehearsal if required to enable Cloud Backup/PITR. Keep the staging project/cluster and credentials separate from production. | Confirm Atlas, the tier after a cost estimate, and whether the app's required MongoDB/Mongoose behavior passes a staging compatibility check. |
| Application hosting | AWS ECS on Fargate in `ap-south-1` for the Node API; S3 plus CloudFront for the built React frontend; an HTTPS Application Load Balancer in front of the API; Secrets Manager for runtime secrets. Use immutable image digests and an ECS deployment circuit breaker. | The ₹35,000/month ceiling is approved for planning. Architecture and network design still need review, and current AWS/Atlas estimates must fit under the ceiling before any resource is created. Fargate is available in Mumbai; see [AWS Fargate regions](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate-Regions.html). |
| Domain and DNS | The WareFlow legal entity should own the registrar account and domain. Route 53 is the proposed DNS operator; grant DNS change access to a named platform operator using an individual least-privilege role. If the legal entity does not exist yet, the founder can hold the account temporarily and transfer it to the entity when formed. Use an external mailbox for the AWS root account rather than an address on a domain that depends on that same account. | Supply the legal registrant and confirm who will be the temporary/permanent primary DNS operator. AWS documents the account/domain email recovery dependency in its [Route 53 registration guidance](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/domain-register.html). |
| Monthly budget | Historical planning ceiling: ₹35,000/month, including normal taxes, for the proposed always-on AWS/Atlas staging shape. This amount has not been approved for spending. | Deferred. Do not provision or incur costs under the current zero-cost direction. Recalculate only if deployment planning resumes. |
| Backups | Historical proposal: continuous point-in-time recovery with a 7-day restore window, hourly snapshots retained at least 7 days, plus daily snapshots retained 35 days. | Deferred. Not configured; do not purchase a database tier or backup service for this proposal. |
| Recovery targets | Historical planning targets: RPO at most 5 minutes inside the 7-day PITR window and 24 hours for older daily snapshots; RTO targets of 4 hours for PITR and 8 hours for older snapshots. | Deferred. These are not service guarantees and do not trigger provisioning. |
| Errors and uptime | CloudWatch logs/metrics/alarms for AWS services, an HTTPS health check, and an SNS email topic for notifications. Scrub credentials, tokens, email addresses, and customer payloads from logs. Atlas-native alerts should notify the same operations mailbox. Proposed primary responder is the founder/platform operator; proposed backup is a second technical operator. Proposed pilot coverage is weekdays 09:00–18:00 Asia/Kolkata, with a 30-minute acknowledgement target during those hours; no 24/7 response is promised. | Provide the actual shared mailbox and the names of the primary and backup responders; approve or revise the hours and acknowledgement target. CloudWatch can notify SNS topics: [CloudWatch alarm notifications](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/AlarmThatSendsEmail.html). |

Atlas supports AWS Mumbai (`ap-south-1`). Atlas continuous backup supports point-in-time recovery; the selected tier, restore-window settings, and backup schedule must be checked against the current Atlas plan and quote before approval. See [Atlas AWS regions](https://www.mongodb.com/docs/atlas/reference/amazon-aws/) and [Atlas point-in-time recovery](https://www.mongodb.com/docs/atlas/recover-pit-continuous-cloud-backup/).

### Budget estimate assumptions

The ₹35,000 ceiling is an approved planning limit, not a quote or proof that the design fits. MongoDB's public pricing lists dedicated M10 from $0.08/hour before region/configuration differences; continuous backup and hourly/daily snapshots add cost. Fargate is billed by task resources and runtime; the load balancer and NAT gateway also have hourly charges. Exchange rates, Mumbai regional rates, tax, backup storage, and data transfer can change the total. Use current provider calculators for the exact chosen design and set account-level alerts before starting services. See [MongoDB pricing](https://www.mongodb.com/pricing), [Atlas backup cost guidance](https://www.mongodb.com/docs/atlas/recover-pit-continuous-cloud-backup/), [Fargate pricing](https://aws.amazon.com/fargate/pricing/), [ALB pricing](https://aws.amazon.com/elasticloadbalancing/pricing/), and [NAT gateway pricing](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html).

## Proposed staging shape

```mermaid
flowchart LR
  U[Tester browser] --> CF[CloudFront + S3 frontend]
  CF --> ALB[HTTPS API load balancer]
  ALB --> ECS[ECS Fargate Node API]
  ECS --> ATLAS[Atlas staging replica set\nap-south-1]
  ECS --> SEC[Secrets Manager]
  ECS --> CW[CloudWatch logs and alarms]
  CW --> SNS[SNS operations email]
  ATLAS --> AAL[Atlas alert rules]
  AAL --> SNS
```

The diagram is a plan only. Create no staging AWS account resources, Atlas deployment, domain, Route 53 zone, certificate, or IAM roles until the owner approves the concrete design and budget.

### Staging data and provider settings

- Seed only fictional companies, users (`example.test`), warehouses, SKUs, suppliers, purchase orders, receipts, stock movements, and customer orders. Do not copy production or real customer data.
- Keep the staging database URI, session/JWT secret, Mailpit or email sandbox configuration, and Razorpay test credentials in an environment-specific secret store. Never place values in Git, screenshots, task definitions, or logs.
- Set `RAZORPAY_MODE=test`; accept only an `rzp_test_` key ID; use a separate test webhook secret and staging webhook endpoint. Never put a Live key in a staging secret. If private Test Mode credentials are absent, checkout remains disabled and use the mocked integration suite.
- Route staging email to Mailpit or verified sandbox recipients only. Do not send messages to real customers.
- Add a production hostname only after a separately approved release plan. Staging should use its own hostname and cookies/CORS configuration.

## Staging deployment rehearsal

1. Approve a cost estimate, account owner, access roles, domain owner, and alert responders. Create separate staging and production accounts/projects only after that approval.
2. Build/test from a reviewed commit. Publish immutable frontend and container artifacts; record the commit and artifact digests.
3. Configure staging-only secrets and origins. Verify database allowlisting/private connectivity and TLS. Keep checkout off until private Test Mode credentials and the staging webhook secret are configured.
4. Before a schema or index change, review current index state and migration steps. Take a staging backup and use an explicit migration job; do not run production migrations as part of a staging deploy.
5. Deploy the API revision with health checks and rollback-on-deployment-failure, then publish the frontend. AWS ECS supports rollback for failed rolling deployments: [ECS deployment failure detection](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-failure-detection.html).
6. Smoke-test `/api/health`, login, tenant isolation, all role navigation, account invite/verification/recovery links, inbound receiving through putaway, inventory/report totals, order picking through delivery, and audit records using only fictional data.
7. Exercise a Razorpay Test Mode checkout and signed test webhook only if real private Test Mode credentials are configured by the operator. Verify one captured event activates exactly one month and duplicate delivery does not add time. Otherwise use the mocked checkout integration test and record external checkout as unverified.
8. Check error, latency, 5xx, task-health, database, and uptime alerts; prove the alert reaches the chosen mailbox and a named responder acknowledges it. Record the rollback revision and restore drill result.

AWS documents ECS integration with Secrets Manager for injecting runtime values; the task execution role should be limited to the staging secret ARNs it needs: [ECS secret configuration](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/secrets-envvar-secrets-manager.html).

## Proposed restore runbook

Use this runbook for a staging restore drill first. A production restore remains a separately approved operation.

1. Declare the incident and record the UTC detection time, affected environment, suspected corruption window, incident lead, and chosen recovery point.
2. Stop staging writes by putting the app into maintenance/read-only mode or stopping the staging API service. Do not point the app at a backup while writes continue.
3. Restore Atlas to a **new isolated cluster** in the staging project and region, choosing a timestamp immediately before the incident. Never overwrite the source cluster during a drill.
4. Wait for the new cluster to become healthy. Set a new staging-only database credential, network allowlist, and secret version. Keep the restored database inaccessible to public networks.
5. Run schema/index checks and the application health check. Validate tenant isolation and compare representative record counts and invariants: received = accepted + quarantined/rejected; stock ledger agrees with on-hand/available; dispatch replay deducts once; subscription/payment test events remain isolated to test tenants.
6. With a synthetic Company Admin, test sign-in, role denials, inventory/report reads, one safe inventory operation, and (if test credentials exist) a signed Test Mode webhook. Confirm the restored data point and no live provider keys.
7. Record actual RPO as the time between the selected recovery point and incident start, and actual RTO from incident declaration to validated service. If targets are missed, revise the design or targets before launch.
8. Route staging to the restored cluster only after validation. Keep the original isolated and read-only until the incident lead accepts the recovered environment. Delete it only after explicit review and evidence retention.
9. Record the operator, commands/actions, timestamps, restore identifier, validation results, and follow-up actions. Run this rehearsal quarterly and after material changes to database tier or backup policy.

## Open decisions before IaC or deployment work

The following people and implementation details remain open:

1. The legal entity/registrant and named primary DNS operator.
2. The primary and backup alert responders, operations email address, support hours, and acceptable acknowledgement time.
3. A current itemized AWS and Atlas estimate, including backup costs, demonstrating the design fits under the approved **₹35,000/month** planning ceiling.
4. Confirmation that the selected Atlas tier supports the approved 7-day PITR, hourly snapshots retained at least 7 days, and 35-day daily snapshot targets.

After these open items are resolved, review the concrete design and runbooks before any deployment approval. The approved budget and recovery targets do not authorize resource creation. No infrastructure has been provisioned.
