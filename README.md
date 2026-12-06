# No Stress Entertainment | Full-Stack Ticketing Web Application

Event ticketing platform built in **Blue, Black & White** with user accounts, automated **Paystack** NGN checkout & webhooks, instant scannable **QR e-tickets**, **Newsletter Studio**, **Concierge & WhatsApp** support, **Organizer Portal**, and **Admin Command Center**, hosted end-to-end on **Cloudflare**.

## Tech Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Pure Vanilla CSS (`src/app/globals.css`)
- **Hosting**: Cloudflare Workers via `@opennextjs/cloudflare` + `wrangler` (`wrangler.jsonc`)
- **Database**: Cloudflare D1 (`no-stress-db`, schema in `db/d1-schema.sql`)
- **Media Storage**: Cloudflare Workers Static Assets + Cloudflare R2 (`/api/media/*`)
- **Authentication**: `bcryptjs` password hashing + HMAC-SHA256 signed HTTP-only session cookies (`user`, `organizer`, `admin` roles)
- **Payments**: Paystack Transaction Initialize, Verify & HMAC-SHA512 Webhook Receiver (`/api/paystack/*`)
- **Digital Passes**: `qrcode` serialized `NSE-XXXX-XXXX` scannable tickets + live Organizer Gate Check-In

## Running Locally

```bash
npm install
npm run dev
```

## Deploying to Cloudflare Workers

```bash
npm run cf-build
npx wrangler deploy
```

Set production secrets on Cloudflare Workers (never commit real secrets):

```bash
npx wrangler secret put SESSION_SECRET
npx wrangler secret put ADMIN_EMAIL
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put PAYSTACK_SECRET_KEY
```

Point your Paystack Webhook URL to:
`https://<your-domain>/api/paystack/webhook` (verifies `x-paystack-signature` using HMAC-SHA512).
