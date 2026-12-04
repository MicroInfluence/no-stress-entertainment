# No Stress Entertainment — Full-Stack Ticketing Web Application

A seamless, high-craft event ticketing platform built in **Blue, Black & White** with user accounts, automated **Paystack** NGN checkout & webhooks, instant scannable **QR e-tickets**, **Newsletter Studio**, multi-channel **Concierge & WhatsApp** support, **Organizer Portal**, and **Admin Command Center**.

## Tech Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Pure Vanilla CSS (`src/app/globals.css`) + `lucide-react` icons
- **Database**: Relational SQLite via Node.js 22+ built-in `node:sqlite` (`data/nostress.db` — auto-created and seeded on first run)
- **Authentication**: `bcryptjs` password hashing + HMAC-SHA256 signed HTTP-only session cookies (`user`, `organizer`, `admin` roles)
- **Payments**: Paystack Transaction Initialize, Verify & HMAC-SHA512 Webhook Receiver (`/api/paystack/*`) with automatic Interactive Sandbox fallback when API keys are omitted
- **Digital Passes**: `qrcode` serialized `NSE-XXXX-XXXX` scannable tickets + live Organizer Gate Check-In

## Running Locally (and Over Home Wi-Fi)

Requires **Node.js 22.5+** (for built-in `node:sqlite`).

```bash
npm install
npm run dev -- --hostname 0.0.0.0 --port 3000
```

- On your computer: `http://localhost:3000`
- On any phone/laptop on your Home Wi-Fi: `http://<YOUR-COMPUTER-WIFI-IP>:3000`

## Enabling Live / Test Paystack API Keys

Copy `.env.example` to `.env.local` and add your Paystack keys from the Paystack Developer Dashboard:

```env
APP_URL=http://localhost:3000
SESSION_SECRET=replace_with_a_long_random_secret
PAYSTACK_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxxxxxxxxxxx
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_test_xxxxxxxxxxxxxxxxxxxxxxxxx
NEXT_PUBLIC_WHATSAPP_NUMBER=2348091112233
```

Point your Paystack Webhook URL to:
`https://<your-domain>/api/paystack/webhook` (verifies `x-paystack-signature` using HMAC-SHA512).

## Pre-Seeded Demo Accounts

All demo accounts use password: **`nostress123`** (also available via 1-click buttons in the Sign In modal):

| Portal | Email | Role | Highlights |
| :--- | :--- | :--- | :--- |
| **Visitor / User** | `ada@nostress.ng` | `user` | Pre-loaded QR e-tickets (`NSE-WAVE-94K2`), Paystack receipts, wishlisted events |
| **Organizer** | `organizer@nostress.ng` | `organizer` | PulseLagos Live events, multi-tier event publisher, QR gate scanner, Paystack subaccount payouts |
| **Admin** | `admin@nostress.ng` | `admin` | Event & organizer moderation, Paystack HMAC webhook audit log, Newsletter Broadcast Studio, Contact Inbox |
