# EventMaster production checklist

## Before deployment

- Run `npm ci`, `npm run test:unit`, `npx tsc --noEmit`, and `npm run build`.
- From `mobile/`, run `npm ci`, `npx tsc --noEmit`, and `npx expo export --platform android`.
- Run the complete `database-setup.sql` against the production PostgreSQL database.
- Set a long random `JWT_SECRET`; never use the fallback value.
- Configure `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, and the WhatsApp, Razorpay/Stripe, and cron secrets.
- Configure Stripe webhook endpoint `https://your-domain.example.com/api/payments/stripe-webhook` for `checkout.session.completed` and set `STRIPE_WEBHOOK_SECRET`.
- Configure Razorpay webhook endpoint `https://your-domain.example.com/api/payments/razorpay-webhook` for `payment.captured` and set `RAZORPAY_WEBHOOK_SECRET`.
- Set `RENTAL_LATE_FEE_PER_DAY` to the default INR late fee. Return requests can override it for a specific rental.
- Set `RENTAL_TAX_RATE` and `RENTAL_SECURITY_DEPOSIT` to the business-approved values; customer requests cannot override them.
- If email/SMS notifications are required, configure `RESEND_API_KEY` plus `NOTIFICATION_FROM_EMAIL`, or the Twilio account/from-number variables.
- Confirm production database backups are enabled and test a restore before launch.

## Backups and recovery

Run a daily encrypted PostgreSQL backup from a trusted backup host:

```powershell
$env:PGPASSWORD = '<database-password>'
pg_dump --format=custom --file="eventmaster-$(Get-Date -Format yyyyMMdd-HHmm).dump" "$env:DATABASE_URL"
```

Keep at least 7 daily and 4 weekly copies in separate storage. Restrict backup access and periodically restore a copy into a staging database.

## Monitoring

- Monitor `GET /api/health` and alert on non-200 responses or sustained latency.
- Schedule `POST /api/cron/rental-reminders` daily with the `x-cron-secret` header.
- Alert on failed WhatsApp deliveries, failed payment verification, database errors, and backup failures.
- Review `/api/admin/audit-logs` regularly and rotate secrets after staff changes.

## Web release

- Disconnect the Git repository from Vercel (**Project Settings > Git > Disconnect**) to prevent Git-triggered Vercel builds and deployments. GitHub Actions runs CI only; deploy manually to Vercel when releasing.
- Add all runtime environment variables to Vercel; do not commit `.env` files.
- Verify login, rental conflict detection, invoice PDF, WhatsApp webhook verification, payment verification, and `/api/health` after deployment.

## APK release

- Set `EXPO_PUBLIC_API_URL` to the public HTTPS API URL and `EXPO_PUBLIC_EAS_PROJECT_ID` to the Expo project ID.
- Run `cd mobile; npm ci; npx eas login; npx eas build:configure`.
- Build a signed Android preview with `npx eas build --platform android --profile preview`.
- Test login, offline drafts, QR scanning, photos, signatures, GPS tracking, and payments on a physical device.
- Build the store artifact with `npx eas build --platform android --profile production` only after device acceptance testing.

Never put database, JWT, WhatsApp access, Razorpay secret, or Stripe secret values in the mobile app or public `EXPO_PUBLIC_*` variables.
