# EventMaster implementation plan

## Delivery order

- [x] Foundation: authentication, role-based dashboards, rental API, WhatsApp aliases, printable rental bill.
- [x] Milestone 1: date-range availability, pending stock reservations, and conflict detection.
- [x] Milestone 2: returns, overdue alerts, extensions, maintenance status, damage/lost-item charges.
- [x] Milestone 3: security deposits, partial payments, balances, late fees, refunds, and payment status.
- [x] Milestone 4: GST invoices, discounts/coupons, advance receipts, sequential invoice numbers, downloadable PDFs.
- [~] Milestone 5: WhatsApp confirmations, reminders, return notices, bill/payment links, and webhook intake. (In progress)
- [~] Milestone 6: staff permissions, audit logs, reports/charts, CSV export, filters, equipment CRUD, low-stock alerts, suppliers. (In progress)
- [~] Milestone 7: customer history, event templates, favorites, reviews, cancellation policy, notifications, referrals, loyalty. (In progress)
- [~] Milestone 8: venues, vendors, catering/decor packages, guests, seating, checklists, staff assignment, timelines, quotations. (In progress)
- [~] Milestone 9: mobile push notifications, offline drafts, condition photos, QR handover, signatures, GPS delivery, admin alerts. (In progress: native build/device validation remains)
- [ ] Milestone 10: automated tests, security hardening, backups, monitoring, production release checklist.

## Current milestone acceptance criteria

- Equipment availability can be queried for a start and end date.
- Pending and confirmed rentals reserve units for overlapping dates.
- A new rental is rejected when the requested quantity exceeds date-range availability.
- Rental creation and item rows are written atomically.
- Confirming or cancelling a rental changes its reservation state without corrupting physical stock.
