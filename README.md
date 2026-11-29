# The House of Sayssy — sayssy.in

Next.js 15 + MongoDB e-commerce store with admin panel, coupons, Razorpay and Delhivery.

## Environment variables (Railway → service → Variables)
See `.env.example`. Required: `MONGO_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `AUTH_SECRET`, `UPLOAD_DIR` (Railway volume mount, e.g. `/data/uploads`), `SITE_URL`.
Payments: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
Shipping: `DELHIVERY_TOKEN`, `DELHIVERY_MODE` (`live`/`staging`), `DELHIVERY_PICKUP_NAME` (or set in Admin → Settings).

## Admin
`/admin` — dashboard, orders (Delhivery shipment, label, tracking, pickup, refunds), products (photos, sizes, stock, bulk actions), categories, coupons, homepage settings, pages, and one-click **Import from WordPress**.

## Razorpay webhook
URL: `<site>/api/razorpay/webhook`, events `payment.captured`, `payment.failed`.
