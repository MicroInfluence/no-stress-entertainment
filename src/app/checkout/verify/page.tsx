"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { TicketItemData, TicketStubCard } from "@/components/TicketStubCard";
import { formatNaira } from "@/lib/format";

interface VerifiedPayload {
  order: {
    reference: string;
    buyer_name: string;
    buyer_email: string;
    quantity: number;
    total_ngn: number;
    payment_channel: string;
  };
  event: {
    title: string;
    slug: string;
    venue: string;
    city: string;
    event_date: string;
    doors_open: string;
  };
  tier: {
    name: string;
    price_ngn: number;
  };
  tickets: TicketItemData[];
}

function VerifyContent() {
  const searchParams = useSearchParams();
  const reference = searchParams.get("reference") || searchParams.get("trxref") || "";
  const channel = searchParams.get("channel") || "card";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [result, setResult] = useState<VerifiedPayload | null>(null);

  useEffect(() => {
    if (!reference) {
      setError("Missing payment reference.");
      setLoading(false);
      return;
    }

    async function verifyOrder() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/paystack/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference, channel }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not verify payment.");
          return;
        }
        setResult(data);
      } catch {
        setError("Network error verifying payment.");
      } finally {
        setLoading(false);
      }
    }
    verifyOrder();
  }, [reference, channel]);

  if (loading) {
    return (
      <main className="container" style={{ padding: "68px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 56 }}>
          <h1 style={{ fontSize: 26, marginBottom: 8 }}>Confirming Your Payment...</h1>
          <p style={{ color: "var(--nse-slate)" }}>
            Minting your serialized No Stress QR pass(es) for reference{" "}
            <span className="mono">{reference}</span>.
          </p>
        </div>
      </main>
    );
  }

  if (error || !result) {
    return (
      <main className="container" style={{ padding: "68px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 56 }}>
          <h1 style={{ fontSize: 26, marginBottom: 8 }}>Verification Issue</h1>
          <p style={{ color: "var(--nse-slate)", marginBottom: 20 }}>{error}</p>
          <Link href="/discover" className="btn btn-primary">
            Return to Events
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main>
      <section className="portal-header">
        <div className="container">
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }} className="badge badge-success">
            {Number(result.order.total_ngn) === 0 ? "Free Entry Confirmed" : "Payment Verified"}
          </div>
          <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", color: "#fff", marginTop: 12 }}>
            You&apos;re Going to {result.event.title}!
          </h1>
          <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, fontSize: 15 }}>
            {Number(result.order.total_ngn) === 0 ? (
              <>
                <strong style={{ color: "#fff" }}>FREE ENTRY</strong> · Reference{" "}
              </>
            ) : (
              <>
                Paid <strong style={{ color: "#fff" }}>{formatNaira(Number(result.order.total_ngn))}</strong>{" "}
                via {result.order.payment_channel.replace("_", " ").toUpperCase()} · Reference{" "}
              </>
            )}
            <span className="mono" style={{ color: "#6ba4ff" }}>
              {result.order.reference}
            </span>
          </p>

          <div className="no-print" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 20 }}>
            <Link href="/account" className="btn btn-primary">
              Open My Ticket Wallet
            </Link>
            <Link href="/discover" className="btn btn-outline-dark">
              Discover More Nights
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <h2 style={{ fontSize: 22 }}>
            Your Instant QR E-Ticket{result.tickets.length > 1 ? "s" : ""} ({result.tickets.length})
          </h2>
          {result.tickets.map((t) => (
            <TicketStubCard
              key={t.ticket_code}
              ticket={{
                ...t,
                event_title: result.event.title,
                event_slug: result.event.slug,
                venue: result.event.venue,
                city: result.event.city,
                event_date: result.event.event_date,
                doors_open: result.event.doors_open,
                tier_name: result.tier.name,
                price_ngn: result.tier.price_ngn,
              }}
            />
          ))}
        </div>
      </section>
    </main>
  );
}

export default function CheckoutVerifyPage() {
  return (
    <Suspense fallback={<div className="container" style={{ padding: 60 }}>Verifying order reference...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
