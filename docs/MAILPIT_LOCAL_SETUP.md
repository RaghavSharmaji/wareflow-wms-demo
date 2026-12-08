# Local Mailpit setup

WareFlow's account invitation, verification, and recovery messages are delivered only to a local Mailpit inbox during this development step. The backend's Mailpit adapter accepts only `localhost`, `127.0.0.1`, or `::1` over HTTP and sends no email to the public internet.

## Install the verified Windows binary

1. Download the current Windows ZIP from the [official Mailpit releases](https://github.com/axllent/mailpit/releases). Choose `mailpit-windows-amd64.zip` for x64 Windows or `mailpit-windows-arm64.zip` for ARM64.
2. Verify the archive SHA-256 against the checksum published with that exact release before extracting it.
3. Extract `mailpit.exe` into `.local-dev/mailpit/mailpit.exe` at the repository root. `.local-dev/` is ignored by Git. The tested x64 v1.34.0 archive SHA-256 is `8f080d41374bf22686606374a0a483c8563c1bf29ae078179792392ff8c911d7`.
4. From PowerShell at the repository root run:

```powershell
./scripts/start-mailpit.ps1
```

The helper binds both Mailpit ports to loopback only. Open [http://127.0.0.1:8025](http://127.0.0.1:8025) to inspect test messages. Stop it with `./scripts/start-mailpit.ps1 -Stop`.

Configure `backend/.env` using the local-only entries from `.env.example`. The UI runs at `http://localhost:5173` by default. Do not set a production sender or public email provider in this local setup.

## Message types

- New standalone accounts and company applicants receive a one-use email verification link that expires after 24 hours.
- Password recovery links expire after 30 minutes. A successful reset invalidates previous sessions.
- Company invitations expire after 7 days and do not create active membership until accepted.
- Password recovery and email-verification request endpoints return the same message whether or not an eligible account exists. Requests are throttled by a hashed email/IP key.

Use fictional addresses such as `qa-admin@example.test` and `qa-staff@example.test`. Mailpit captures these locally; do not use real customer details.

## Account-flow integration run

The account-action suite is guarded so it accepts only loopback database `wareflow_account_flow_test` on replica set `wareflowAccountFlowTest`. From `backend/`, after starting a disposable instance configured for that replica set on port `27019`, run:

```powershell
$env:WAREFLOW_ACCOUNT_ACTION_TEST_URI = 'mongodb://127.0.0.1:27019/wareflow_account_flow_test?replicaSet=wareflowAccountFlowTest'
$env:MAILPIT_URL = 'http://127.0.0.1:8025'
npm run test:account-actions
Remove-Item Env:WAREFLOW_ACCOUNT_ACTION_TEST_URI
Remove-Item Env:MAILPIT_URL
```

The suite clears and removes only its explicitly guarded database. It creates fictional users and inspects the email links delivered into Mailpit.
