import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import { CookiePreferencesButton } from "@/components/CookieBanner";

export const metadata: Metadata = {
  title: "Terms, Privacy, Cookies & Refund Policy",
  description:
    "Official legal policies for No Stress Entertainment Ltd: Terms of Service, Bank Transfer Verification, Refund Policy, NDPA 2023 Privacy Policy, Cookie Notice, and Organizer Terms.",
  alternates: {
    canonical: "/legal",
  },
};

export default function LegalPage() {
  return (
    <main>
      <section className="portal-header">
        <div className="container">
          <div className="eyebrow">Trust, Safety &amp; NDPA 2023 Compliance</div>
          <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", color: "#fff" }}>
            Terms, Privacy, Cookies &amp; Refund Policy
          </h1>
          <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, maxWidth: 680 }}>
            Governing ticket purchases, bank transfer verification, QR gate admission, attendee data protection, cookies, and organizer settlements on No Stress Entertainment Ltd.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 18 }}>
            <a href="#terms" className="btn btn-outline-dark btn-sm">Terms of Service</a>
            <a href="#bank-transfers" className="btn btn-outline-dark btn-sm">Bank Transfers</a>
            <a href="#refunds" className="btn btn-outline-dark btn-sm">Refunds</a>
            <a href="#privacy" className="btn btn-outline-dark btn-sm">Privacy (NDPA 2023)</a>
            <a href="#cookies" className="btn btn-outline-dark btn-sm">Cookies</a>
            <a href="#organizers" className="btn btn-outline-dark btn-sm">Organizer Terms</a>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 880 }}>
          <article id="terms" className="panel">
            <h2 style={{ fontSize: 22, marginBottom: 10 }}>1. Terms of Service &amp; Ticket Admission</h2>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              No Stress Entertainment Ltd operates this digital ticketing platform and curates live experiences across Nigeria. Each approved booking issues a serialized QR pass (format: <code className="mono">NSE-XXXX-XXXX</code>) valid strictly for single entry at the stated venue and event date.
            </p>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              <strong>Anti-Reselling Policy (1 Ticket Limit):</strong> To keep pricing fair and stop scalpers, each email address and phone number is limited to 1 ticket per event. Resold, duplicated, or altered QR codes may be cancelled without refund. Once a ticket is scanned and checked in at the venue gate, duplicate screenshots cannot be admitted.
            </p>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75 }}>
              <strong>Age &amp; Venue Rules:</strong> Club nights and marked nightlife events are strictly 18+ unless stated otherwise. Venue security reserves the right of admission for safety, dress code, or disruptive conduct.
            </p>
          </article>

          <article id="bank-transfers" className="panel">
            <h2 style={{ fontSize: 22, marginBottom: 10 }}>2. Bank Transfer Checkout &amp; Receipt Verification</h2>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              For bank transfer orders, buyers must transfer the exact total shown at checkout only to the official No Stress Entertainment Ltd accounts listed on the checkout page (Kuda MFB or Moniepoint MFB) and upload a genuine payment receipt (JPG, PNG, WebP, AVIF, or clean PDF).
            </p>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75 }}>
              Orders remain pending until our Admin team confirms funds and approves the receipt. Upon approval, your confirmation email and scannable QR gate pass are delivered automatically. Submitting edited, fraudulent, or malicious files leads to immediate cancellation and access blocking.
            </p>
          </article>

          <article id="refunds" className="panel">
            <h2 style={{ fontSize: 22, marginBottom: 10 }}>3. Refund, Reschedule &amp; Cancellation Policy</h2>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              All confirmed ticket sales are final unless an event is cancelled by the organizer or No Stress Entertainment Ltd. If an event is cancelled, verified orders are refunded to the original payment channel within 5 to 7 business days. For rescheduled events, existing QR passes automatically remain valid for the new date.
            </p>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75 }}>
              Platform service fees (5%, capped at ₦5,000) cover order verification, ticketing infrastructure, and QR delivery and are non-refundable except in full event cancellations. If you accidentally overpay or transfer twice, contact{" "}
              <a href="mailto:info@nostressentertainment.com" style={{ color: "var(--nse-blue)", fontWeight: 700 }}>
                info@nostressentertainment.com
              </a>{" "}
              or WhatsApp <strong className="mono">+234 814 735 7287</strong> with your Order Reference.
            </p>
          </article>

          <article id="privacy" className="panel">
            <h2 style={{ fontSize: 22, marginBottom: 10 }}>4. Privacy Policy (NDPA 2023 Compliance)</h2>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              No Stress Entertainment Ltd processes personal data in accordance with the <strong>Nigeria Data Protection Act (NDPA 2023)</strong>. We collect only the information needed to fulfill tickets, prevent fraud, and run organizer payouts:
            </p>
            <ul style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, paddingLeft: 20, marginBottom: 12 }}>
              <li><strong>Attendees:</strong> Full name, email address, WhatsApp/phone number, order history, and uploaded bank transfer receipts.</li>
              <li><strong>Organizers:</strong> Contact name, brand/organization name, email, phone number, event listings, and settlement bank account details.</li>
              <li><strong>Security Data:</strong> IP addresses temporarily logged for edge rate limiting, brute-force defense, and anti-scalping checks.</li>
            </ul>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              <strong>Infrastructure &amp; Storage:</strong> We never sell personal data. Platform hosting, edge firewall protection, and encrypted database storage are powered by <strong>Cloudflare</strong>, and transactional ticket and password-reset emails are delivered via <strong>Resend</strong>. Uploaded bank receipts are stored under non-indexed, private randomized keys used solely for payment verification and accounting.
            </p>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75 }}>
              <strong>Your Data Rights:</strong> Under NDPA 2023, you may request access to, correction of, or deletion of your personal data (subject to statutory accounting retention for paid orders) by emailing{" "}
              <a href="mailto:info@nostressentertainment.com" style={{ color: "var(--nse-blue)", fontWeight: 700 }}>
                info@nostressentertainment.com
              </a>
              .
            </p>
          </article>

          <article id="cookies" className="panel">
            <h2 style={{ fontSize: 22, marginBottom: 10 }}>5. Cookie Policy</h2>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              We keep cookies minimal and transparent:
            </p>
            <ul style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, paddingLeft: 20, marginBottom: 10 }}>
              <li>
                <strong>Strictly Necessary Cookie (<code className="mono">nse_session</code>):</strong> Encrypted <code className="mono">HttpOnly</code> session cookie required to keep signed-in attendees, organizers, and admins securely authenticated. Always active when logged in.
              </li>
              <li>
                <strong>Preference Storage (<code className="mono">nse_cookie_consent</code>):</strong> Remembers whether you accepted optional analytics cookies or chose Essential Only.
              </li>
              <li>
                <strong>Optional Analytics Cookies:</strong> Only activated if you select <em>Accept All</em> in the cookie banner, helping us understand traffic sources and improve event discovery.
              </li>
            </ul>
            <CookiePreferencesButton />
          </article>

          <article id="organizers" className="panel">
            <h2 style={{ fontSize: 22, marginBottom: 10 }}>6. Organizer &amp; Payout Settlement Terms</h2>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              Every new event and edit submitted by an organizer on <span className="mono">organizers.nostressentertainment.com</span> undergoes HQ Admin review before publishing live. No Stress Entertainment Ltd reserves the right to pause or reject misleading, unlawful, or unverified listings.
            </p>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75 }}>
              Organizers receive net ticket sales (95% after the platform fee) payable to their designated Nigerian settlement bank upon Admin review of each payout request. Organizers cannot request more than their verified available balance and remain solely responsible for event execution, venue licensing, safety, and refund liability if they cancel an event.
            </p>
          </article>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/about#contact" className="btn btn-outline">
              Questions? Contact Concierge
            </Link>
            <a
              href="mailto:info@nostressentertainment.com"
              className="btn btn-primary"
            >
              Email info@nostressentertainment.com
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
