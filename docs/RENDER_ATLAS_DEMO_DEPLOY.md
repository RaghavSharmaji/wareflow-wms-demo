# Render and Atlas Demo Deployment

This guide deploys the WareFlow frontend and API to Render's free services and connects the API to a MongoDB Atlas Free cluster. It is for a demo with fictional data, not production. The API's free Render instance sleeps after inactivity, and the Atlas Free cluster has limited storage and throughput.

## Before creating services

1. Push this repository to a Git provider account that Render can access. The deployment uses `render.yaml` at the repository root. Do not commit `.env` files or credentials.
2. Create a MongoDB Atlas Free cluster. Use a dedicated demo database user, a strong unique password, and Atlas Network Access. For this demo, Atlas must allow connections from Render's outbound addresses; Atlas commonly requires `0.0.0.0/0` for hosts with changing egress IPs. Restrict database access to the dedicated user and demo database, and do not put real customer data in this cluster.
3. Copy the Atlas `mongodb+srv://` connection string. Set its database name to `wareflow_demo` and URL-encode special characters in the username or password.

## Create the Render Blueprint

1. In Render, choose **New → Blueprint** and connect the repository and branch containing `render.yaml`.
2. Confirm the Blueprint names and domains are available: `wareflow-wms-api-demo.onrender.com` and `wareflow-wms-demo.onrender.com`. If Render requires different names, update the API's `CORS_ORIGINS` and `PUBLIC_APP_URL`, and the frontend's `VITE_API_URL`, to match the assigned domains before deploying.
3. Enter the prompted values:
   - `MONGODB_URI`: the Atlas connection string for `wareflow_demo`.
   - `SUPER_ADMIN_EMAIL`: the demo administrator email.
   - `SUPER_ADMIN_PASSWORD`: a unique, strong password (12–128 characters).
4. Create the Blueprint and wait for the API and frontend builds to finish. Open `https://wareflow-wms-api-demo.onrender.com/api/health`; a connected service returns HTTP 200 with `status: "ok"`.
5. Open `https://wareflow-wms-demo.onrender.com` and sign in to the provisioned Super Admin account.

## Demo limitations

- The API is configured to skip Puppeteer's Chromium download, so the external catalog scraper is unavailable in this demo.
- Email delivery is deliberately not configured for hosting. Account verification, invitations, and password recovery depend on local Mailpit in this codebase and will not deliver mail from the deployed services. Do not invite real users or use this deployment for customer onboarding.
- Razorpay checkout remains unavailable unless sandbox credentials and a webhook are separately configured. Do not add live payment credentials to this demo.
- Render free web services sleep after 15 minutes without traffic. The first request after sleep can take time to wake the API.
- Do not run migration scripts or index deployment against this demo as part of initial setup. The API creates only its existing startup indexes and provisions a Super Admin from the configured environment.

## Redeployment and cleanup

Automatic deploys are disabled in the Blueprint. Deploy a new commit manually from the Render dashboard after reviewing the changes. To remove the demo, delete both Render services and the dedicated Atlas demo cluster. Keep backups only if you intend to preserve fictional demo records.
