import type { Metadata } from "next";
import React from "react";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms, Privacy & Refund Policy",
  description:
    "Policies governing ticket purchases, settlements, QR gate admission, and attendee privacy on No Stress Entertainment.",
  alternates: {
    canonical: "/legal",
  },
};

export default function LegalPage() {
  return (
    <main>
      <section className="portal-header">
        <div className="container">
          <div className="eyebrow">Trust &amp; Compliance</div>
          <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", color: "#fff" }}>
            Terms, Privacy &amp; Refund Policy
          </h1>
          <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, maxWidth: 620 }}>
            Clear policies governing ticket purchases, settlements, QR gate admission, and attendee data on No Stress Entertainment.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 880 }}>
          <article id="terms" className="panel">
            <h2 style={{ fontSize: 22, marginBottom: 10 }}>1. Terms of Service</h2>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              No Stress Entertainment acts as a ticketing platform and live-experience producer. Each confirmed order generates one or more serialized QR passes (`NSE-XXXX-XXXX`) valid for single entry at the stated venue and date.
            </p>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75 }}>
              Attendees are responsible for keeping QR codes private. Once a ticket code is scanned and stamped at the venue gate, duplicate copies or screenshots cannot be admitted.
            </p>
          </article>

          <article id="refunds" className="panel">
            <h2 style={{ fontSize: 22, marginBottom: 10 }}>2. Refund &amp; Event Cancellation Policy</h2>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              All confirmed ticket sales are final unless an event is cancelled or rescheduled by the organizer. If an event is cancelled, verified orders are refunded to the original payment channel within 5–7 business days.
            </p>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75 }}>
              Platform service fees (5%, capped at ₦5,000) cover payment processing and QR issuance and are non-refundable except in full event cancellations.
            </p>
          </article>

          <article id="privacy" className="panel">
            <h2 style={{ fontSize: 22, marginBottom: 10 }}>3. Privacy &amp; Payment Security</h2>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 10 }}>
              Card numbers, bank details, and USSD authorizations are processed securely by our licensed payment provider. No Stress Entertainment never stores raw card credentials.
            </p>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.75 }}>
              We collect your name, email, and optional phone number strictly to deliver QR tickets, verify gate check-in, and send event updates you opt into.
            </p>
          </article>

          <div>
            <Link href="/about#contact" className="btn btn-outline">
              Questions? Contact Concierge
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
