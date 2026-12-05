# Vercel website deployment

This configuration is for manually deploying the Next.js website from the repository root. The Expo app in `mobile/` is excluded from GitHub website workflow triggers.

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

## 4. Keep GitHub CI; disable Vercel Git deployments

The workflow at `.github/workflows/website-ci.yml` runs website tests, type checking, and a production build on pull requests and pushes to `main`. It does not deploy.

To stop Vercel from building or deploying Git changes, open the Vercel project, go to **Settings > Git**, and select **Disconnect** under **Connected Git Repository**. This leaves the Vercel project and its existing deployments in place, but future Git changes will not deploy automatically.

## 5. Verify deployment

Open a pull request that changes a website file and confirm the GitHub Actions build job passes. No Vercel preview or production deployment is expected from Git changes. Deploy manually through Vercel if a new release is needed, then test:

- `/`
- `/login`
- `/register`
- `/rent-equipment`
- `/api/auth/verify`
- admin login and rental management

The workflow ignores changes that only touch `mobile/**`.
