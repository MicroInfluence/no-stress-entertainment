# No Stress Entertainment — Full-Stack Ticketing Web Application

A seamless, high-craft event ticketing platform built in **Blue, Black & White** with user accounts, automated **Paystack** NGN checkout & webhooks, instant scannable **QR e-tickets**, **Newsletter Studio**, multi-channel **Concierge & WhatsApp** support, **Organizer Portal**, and **Admin Command Center**.

## Tech Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Pure Vanilla CSS (`src/app/globals.css`)
- **Database**: Relational SQLite via Node.js 22+ built-in `node:sqlite` (`data/nostress.db`) with Neon Postgres schema ready in `db/schema.sql`
- **Authentication**: `bcryptjs` password hashing + HMAC-SHA256 signed HTTP-only session cookies (`user`, `organizer`, `admin` roles)
- **Payments**: Paystack Transaction Initialize, Verify & HMAC-SHA512 Webhook Receiver (`/api/paystack/*`)
- **Digital Passes**: `qrcode` serialized `NSE-XXXX-XXXX` scannable tickets + live Organizer Gate Check-In

## Running Locally (and Over Home Wi-Fi)

Requires **Node.js 22.5+** (for built-in `node:sqlite`).

```bash
npm install
npm run dev -- --hostname 0.0.0.0 --port 3000
```

- On your computer: `http://localhost:3000`
- On any phone/laptop on your Home Wi-Fi: `http://<YOUR-COMPUTER-WIFI-IP>:3000`

## Environment Configuration

Copy `.env.example` to `.env.local` and configure your production secrets, HQ Admin credentials, database URLs, and Paystack keys:

```env
APP_URL=https://your-domain.com
NEXT_PUBLIC_SITE_URL=https://your-domain.com
NEXT_PUBLIC_ROOT_DOMAIN=your-domain.com
SESSION_SECRET=replace_with_a_long_random_secret
ADMIN_EMAIL=admin@your-domain.com
ADMIN_PASSWORD=replace_with_a_strong_password
PAYSTACK_SECRET_KEY=<your_paystack_secret_key>
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=<your_paystack_public_key>
NEXT_PUBLIC_WHATSAPP_NUMBER=2348030834373
```

Point your Paystack Webhook URL to:
`https://<your-domain>/api/paystack/webhook` (verifies `x-paystack-signature` using HMAC-SHA512).
