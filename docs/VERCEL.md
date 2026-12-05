# Vercel website deployment

This configuration deploys the Next.js website from the repository root. The Expo app in `mobile/` is intentionally excluded from Vercel builds and GitHub website triggers.

## 1. Create the Vercel project

1. Import the repository into Vercel, or create a blank Vercel project.
2. Keep the project root set to the repository root.
3. Use the Next.js framework preset.
4. Leave the mobile folder out of the Vercel project root.
5. The checked-in `vercel.json` uses `npm ci` and `npm run build`.

## 2. Configure production environment variables

Add these in Vercel Project Settings > Environment Variables for Production, Preview, and Development as appropriate:

```text
DATABASE_URL
JWT_SECRET
NEXT_PUBLIC_APP_URL
NEXT_PUBLIC_WHATSAPP_NUMBER
WHATSAPP_VERIFY_TOKEN
WHATSAPP_ACCESS_TOKEN
WHATSAPP_PHONE_NUMBER_ID
WHATSAPP_APP_SECRET
WHATSAPP_GRAPH_VERSION
CRON_SECRET
RAZORPAY_KEY_ID
RAZORPAY_KEY_SECRET
RAZORPAY_WEBHOOK_SECRET
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
```

The checked-in `vercel.json` schedules `/api/cron/rental-reminders` daily at 03:00 UTC. Vercel sends the configured cron authorization header; keep `CRON_SECRET` set in the Vercel project so the endpoint can authenticate it.

Never commit real values. Use separate database credentials and JWT secrets for production.

## 3. Prepare the production database

Run `database-setup.sql` against the production PostgreSQL database before the first live deployment. The web server only connects to PostgreSQL at runtime; Vercel does not run the SQL migration automatically.

## 4. Enable GitHub CI deployment

The workflow at `.github/workflows/website-ci.yml` builds the website on pull requests and pushes to `main`. A push to `main` deploys the prebuilt website artifact to Vercel.

Add these GitHub repository secrets:

```text
VERCEL_TOKEN
VERCEL_ORG_ID
VERCEL_PROJECT_ID
```

Find the IDs with the Vercel CLI after authenticating:

```powershell
npm install --global vercel
vercel login
vercel link
Get-Content .vercel\project.json
```

Copy `orgId` to `VERCEL_ORG_ID` and `projectId` to `VERCEL_PROJECT_ID`. Create a Vercel token from the Vercel account settings and add it as `VERCEL_TOKEN`.

## 5. Verify deployment

Open a pull request that changes a website file. The build job must pass. Merge it into `main`, then confirm the deployment job completes and test:

- `/`
- `/login`
- `/register`
- `/rent-equipment`
- `/api/auth/verify`
- admin login and rental management

The workflow ignores changes that only touch `mobile/**`, so mobile work does not deploy the website.
