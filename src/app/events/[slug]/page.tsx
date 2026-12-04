"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  Heart,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  calculateServiceFee,
  formatEventDate,
  formatEventTime,
  formatNaira,
} from "@/lib/format";
import { useAuth } from "@/components/AuthContext";
import {
  InitializedCheckout,
  PaystackCheckoutModal,
} from "@/components/PaystackCheckoutModal";

interface TierItem {
  id: number;
  name: string;
  description: string;
  price_ngn: number;
  quantity_total: number;
  quantity_sold: number;
  remaining: number;
  perks: string[];
}

interface EventDetail {
  id: number;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  vibe: string;
  city: string;
  venue: string;
  address: string;
  event_date: string;
  doors_open: string;
  cover_image: string;
  organizer_name: string;
  organization_name: string;
  organizer_verified: number;
  highlights: string[];
  tiers: TierItem[];
  saved: boolean;
}

export default function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { user, openAuthModal, pushToast } = useAuth();

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTierId, setSelectedTierId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [initializing, setInitializing] = useState(false);
  const [checkoutData, setCheckoutData] = useState<InitializedCheckout | null>(null);

  useEffect(() => {
    if (user) {
      setBuyerName((prev) => prev || user.name);
      setBuyerEmail((prev) => prev || user.email);
      setBuyerPhone((prev) => prev || user.phone || "");
    }
  }, [user]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/events/${slug}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setEvent(data.event);
          if (data.event?.tiers?.length > 0) {
            setSelectedTierId(data.event.tiers[0].id);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [slug]);

  async function handleToggleSave() {
    if (!event) return;
    if (!user) {
      openAuthModal("login");
      return;
    }
    const res = await fetch(`/api/events/${event.slug}/save`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setEvent({ ...event, saved: data.saved });
      pushToast(data.saved ? "Saved to your wishlist!" : "Removed from wishlist.");
    }
  }

  function handleShare() {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      pushToast("Event link copied to clipboard!");
    }
  }

  async function handleStartPaystackCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!event || !selectedTierId) return;

    setInitializing(true);
    try {
      const res = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_id: event.id,
          tier_id: selectedTierId,
          quantity,
          buyer_name: buyerName,
          buyer_email: buyerEmail,
          buyer_phone: buyerPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || "Could not start checkout.", "error");
        return;
      }

      if (data.mode === "live") {
        window.location.href = data.authorizationUrl;
        return;
      }

      setCheckoutData(data as InitializedCheckout);
    } catch {
      pushToast("Network error starting Paystack checkout.", "error");
    } finally {
      setInitializing(false);
    }
  }

  if (loading) {
    return (
      <main className="container" style={{ padding: "64px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 48 }}>
          Loading event experience...
        </div>
      </main>
    );
  }

  if (!event) {
    return (
      <main className="container" style={{ padding: "64px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 48 }}>
          <h1 style={{ fontSize: 28, marginBottom: 10 }}>Event Not Found</h1>
          <p style={{ color: "var(--nse-slate)", marginBottom: 20 }}>
            This experience may have wrapped up or moved.
          </p>
          <Link href="/" className="btn btn-primary">
            Explore Live Events
          </Link>
        </div>
      </main>
    );
  }

  const activeTier =
    event.tiers.find((t) => t.id === selectedTierId) || event.tiers[0];
  const subtotal = (activeTier?.price_ngn || 0) * quantity;
  const serviceFee = calculateServiceFee(subtotal);
  const total = subtotal + serviceFee;

  return (
    <main>
      <section className="detail-hero">
        <div className="container">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <Link href="/" className="btn btn-outline-dark btn-sm">
              <ArrowLeft size={14} /> Back to Events
            </Link>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={handleToggleSave} className="btn btn-outline-dark btn-sm">
                <Heart size={14} fill={event.saved ? "currentColor" : "none"} />
                {event.saved ? "Saved" : "Save"}
              </button>
              <button type="button" onClick={handleShare} className="btn btn-outline-dark btn-sm">
                <Share2 size={14} /> Share
              </button>
            </div>
          </div>

          <div style={{ marginTop: 22 }}>
            <span className="badge badge-blue" style={{ marginBottom: 12 }}>
              {event.vibe} · {event.city}
            </span>
            <h1 style={{ fontSize: "clamp(32px, 4.5vw, 50px)", color: "#fff" }}>{event.title}</h1>
            <p style={{ fontSize: 16, color: "#c2cde2", marginTop: 10, maxWidth: 720 }}>
              {event.tagline}
            </p>

            <div
              style={{
                marginTop: 20,
                display: "flex",
                flexWrap: "wrap",
                gap: 22,
                fontSize: 14,
                color: "#dce6f7",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                <Calendar size={16} color="#6ba4ff" />
                {formatEventDate(event.event_date)} · {formatEventTime(event.event_date)}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                <Clock size={16} color="#6ba4ff" />
                Doors Open: {event.doors_open}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                <MapPin size={16} color="#6ba4ff" />
                {event.venue}, {event.city}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 32 }}>
        <div className="container detail-layout">
          {/* Left Column: Visual & Story */}
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div className="detail-banner">
              <img src={event.cover_image} alt={event.title} />
            </div>

            <div className="panel">
              <h2 style={{ fontSize: 22, marginBottom: 12 }}>About This Experience</h2>
              <p style={{ fontSize: 15, color: "var(--nse-slate)", lineHeight: 1.75 }}>
                {event.description}
              </p>

              {event.highlights.length > 0 && (
                <div style={{ marginTop: 24 }}>
                  <h3 style={{ fontSize: 16, marginBottom: 12 }}>What&apos;s Included in the Vibe</h3>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                    {event.highlights.map((h, i) => (
                      <div
                        key={i}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "10px 12px",
                          borderRadius: 10,
                          background: "var(--nse-alabaster)",
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      >
                        <Sparkles size={15} color="var(--nse-blue)" />
                        <span>{h}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div
                style={{
                  marginTop: 24,
                  paddingTop: 18,
                  borderTop: "1px solid var(--nse-border-light)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--nse-slate-light)", fontWeight: 700 }}>
                    Hosted By
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 15, marginTop: 2 }}>
                    {event.organization_name || event.organizer_name}
                  </div>
                </div>
                {event.organizer_verified === 1 && (
                  <span className="badge badge-success">
                    <CheckCircle2 size={13} /> Verified No Stress Partner
                  </span>
                )}
              </div>
            </div>

            <div className="panel">
              <h3 style={{ fontSize: 18, marginBottom: 6 }}>Venue &amp; Arrival</h3>
              <p style={{ fontSize: 14, color: "var(--nse-slate)" }}>
                <strong>{event.venue}</strong> — {event.address || `${event.venue}, ${event.city}`}
              </p>
              <p style={{ fontSize: 13, color: "var(--nse-slate-light)", marginTop: 6 }}>
                Have your QR code open on your phone screen (or printed) when approaching the No Stress Express Lane.
              </p>
            </div>
          </div>

          {/* Right Column: Sticky Paystack Ticket Selector */}
          <aside className="checkout-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h2 style={{ fontSize: 21 }}>Select Your Pass</h2>
              <span className="badge badge-blue">Instant QR</span>
            </div>

            <div>
              {event.tiers.map((t) => {
                const selected = t.id === activeTier?.id;
                const soldOut = t.remaining <= 0;
                return (
                  <div
                    key={t.id}
                    onClick={() => !soldOut && setSelectedTierId(t.id)}
                    className={`tier-option ${selected ? "selected" : ""}`}
                    style={{ opacity: soldOut ? 0.55 : 1 }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <div style={{ fontWeight: 800, fontSize: 15 }}>{t.name}</div>
                      <div className="mono" style={{ fontWeight: 800, fontSize: 16, color: "var(--nse-blue)" }}>
                        {formatNaira(t.price_ngn)}
                      </div>
                    </div>
                    {t.description && (
                      <p style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 4 }}>
                        {t.description}
                      </p>
                    )}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                      {t.perks.map((p, idx) => (
                        <span
                          key={idx}
                          style={{
                            fontSize: 11,
                            padding: "2px 8px",
                            borderRadius: 6,
                            background: selected ? "#fff" : "var(--nse-alabaster)",
                            fontWeight: 600,
                          }}
                        >
                          ✓ {p}
                        </span>
                      ))}
                      <span
                        style={{
                          marginLeft: "auto",
                          fontSize: 11,
                          fontWeight: 700,
                          color: soldOut ? "var(--nse-danger)" : "var(--nse-slate-light)",
                        }}
                      >
                        {soldOut ? "Sold Out" : `${t.remaining} left`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                margin: "16px 0",
                padding: "12px 0",
                borderTop: "1px solid var(--nse-border-light)",
                borderBottom: "1px solid var(--nse-border-light)",
              }}
            >
              <span style={{ fontWeight: 700, fontSize: 14 }}>Quantity</span>
              <div className="qty-stepper">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span>{quantity}</span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(10, activeTier?.remaining || 10, q + 1))
                  }
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>

            <form onSubmit={handleStartPaystackCheckout}>
              <div className="form-group">
                <label className="form-label">Attendee Full Name</label>
                <input
                  className="input"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="e.g. Adaeze Okafor"
                  id="checkout-buyer-name"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email for QR Pass Delivery</label>
                <input
                  className="input"
                  type="email"
                  required
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="you@example.com"
                  id="checkout-buyer-email"
                />
              </div>

              <div className="form-group">
                <label className="form-label">WhatsApp / Phone (Optional)</label>
                <input
                  className="input"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="+234 809 000 0000"
                />
              </div>

              {/* Price Summary */}
              <div
                style={{
                  background: "var(--nse-alabaster)",
                  borderRadius: 12,
                  padding: "12px 14px",
                  marginBottom: 16,
                  fontSize: 13,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ color: "var(--nse-slate)" }}>
                    {quantity}× {activeTier?.name}
                  </span>
                  <span className="mono" style={{ fontWeight: 600 }}>
                    {formatNaira(subtotal)}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ color: "var(--nse-slate)" }}>No Stress Service Fee (5% capped)</span>
                  <span className="mono" style={{ fontWeight: 600 }}>
                    {formatNaira(serviceFee)}
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    paddingTop: 8,
                    borderTop: "1px solid var(--nse-border-light)",
                    fontWeight: 800,
                    fontSize: 16,
                  }}
                >
                  <span>Total (NGN)</span>
                  <span className="mono" style={{ color: "var(--nse-blue)" }}>
                    {formatNaira(total)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={initializing || !activeTier || activeTier.remaining <= 0}
                className="btn btn-primary btn-full btn-lg"
                id="checkout-paystack-submit-btn"
              >
                {initializing
                  ? "Connecting to Paystack..."
                  : `Pay ${formatNaira(total)} with Paystack`}
              </button>

              <div
                style={{
                  marginTop: 12,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  fontSize: 12,
                  color: "var(--nse-slate)",
                }}
              >
                <ShieldCheck size={14} color="var(--nse-blue)" />
                <span>Automated by Paystack · Instant QR Ticket</span>
              </div>
            </form>
          </aside>
        </div>
      </section>

      <PaystackCheckoutModal
        checkout={checkoutData}
        onClose={() => setCheckoutData(null)}
      />
    </main>
  );
}
