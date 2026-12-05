# EventMaster implementation plan

## Delivery order

- [x] Foundation: authentication, role-based dashboards, rental API, WhatsApp aliases, printable rental bill.
- [x] Milestone 1: date-range availability, pending stock reservations, and conflict detection.
- [x] Milestone 2: returns, overdue alerts, extensions, maintenance status, damage/lost-item charges.
- [x] Milestone 3: security deposits, partial payments, balances, late fees, refunds, and payment status.
- [x] Milestone 4: GST invoices, discounts/coupons, advance receipts, sequential invoice numbers, downloadable PDFs.
- [~] Milestone 5: WhatsApp confirmations, reminders, return notices, bill/payment links, and webhook intake. (Booking confirmations, idempotent webhook replies, return/overdue cron alerts, optional checkout links, and Stripe/Razorpay payment webhooks implemented; provider/live verification remains)
- [~] Milestone 6: staff permissions, audit logs, reports/charts, CSV export, filters, equipment CRUD, low-stock alerts, suppliers. (Supplier and purchase workspace implemented; final operational verification remains)
- [~] Milestone 7: customer history, event templates, favorites, reviews, cancellation policy, notifications, referrals, loyalty. (Customer workspace, favorite toggles, cancellation UI, automatic provider notifications, and approved-review display added; live provider verification remains)
- [~] Milestone 8: venues, vendors, catering/decor packages, guests, seating, checklists, staff assignment, timelines, quotations. (Admin management and customer-facing active-resource catalog added; live verification remains)
- [~] Milestone 9: mobile push notifications, offline drafts, condition photos, QR handover, signatures, GPS delivery, admin alerts. (Push registration/delivery, admin booking alerts, EAS APK profile, and Android export validation implemented; physical-device acceptance remains)
- [~] Milestone 10: automated tests, security hardening, backups, monitoring, production release checklist. (Dual-provider payment/webhook hardening, tests, health endpoint, Vercel cron scheduling, and release documentation implemented; backup/restore and live monitoring verification remain)

## Current milestone acceptance criteria

- Equipment availability can be queried for a start and end date.
- Pending and confirmed rentals reserve units for overlapping dates.
- A new rental is rejected when the requested quantity exceeds date-range availability.
- Rental creation and item rows are written atomically.
- Confirming or cancelling a rental changes its reservation state without corrupting physical stock.
