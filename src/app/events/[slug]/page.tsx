"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  calculateServiceFee,
  formatEventDate,
  formatEventTime,
  formatNaira,
  isComingSoonDate,
} from "@/lib/format";
import { useAuth } from "@/components/AuthContext";
import { EventCard, EventCardItem } from "@/components/EventCard";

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

interface EventMerchPreview {
  id: number;
  slug: string;
  title: string;
  price_ngn: number;
  remaining: number;
  images: string[];
  variants: Array<{ name: string; image: string }>;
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
  gallery_images?: string[];
  performers?: string[];
  organizer_name: string;
  organization_name: string;
  organizer_verified: number;
  highlights: string[];
  tiers: TierItem[];
  merch?: EventMerchPreview[];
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
  const [relatedEvents, setRelatedEvents] = useState<EventCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTierId, setSelectedTierId] = useState<number | null>(null);
  const quantity = 1;
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [initializing, setInitializing] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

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
        const [detailRes, listRes] = await Promise.all([
          fetch(`/api/events/${slug}`, { cache: "no-store" }),
          fetch("/api/events", { cache: "no-store" }),
        ]);

        if (detailRes.ok) {
          const data = await detailRes.json();
          setEvent(data.event);
          setActivePhotoIndex(0);
          setLightboxUrl(null);
          if (data.event?.tiers?.length > 0) {
            setSelectedTierId(data.event.tiers[0].id);
          }
        }
        if (listRes.ok) {
          const listData = await listRes.json();
          const others = (listData.events || [])
            .filter((item: EventCardItem) => item.slug !== slug)
            .slice(0, 3);
          setRelatedEvents(others);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [slug]);

  async function handleToggleSave() {
    if (!event) return;
    if (!user || user.role !== "user") {
      openAuthModal("login");
      return;
    }
    const res = await fetch(`/api/events/${event.slug}/save`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setEvent({ ...event, saved: data.saved });
      pushToast(data.saved ? "Saved to your wishlist." : "Removed from wishlist.");
    }
  }

  function handleShare() {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      pushToast("Event link copied to clipboard.");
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
        if (data.existingReference) {
          window.location.href = `/checkout/verify?reference=${encodeURIComponent(
            data.existingReference
          )}&mode=bank_transfer`;
        }
        return;
      }

      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
        return;
      }

      pushToast("Could not open checkout page. Please try again.", "error");
    } catch {
      pushToast("Network error starting checkout.", "error");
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
          <Link href="/discover" className="btn btn-primary">
            Explore Live Events
          </Link>
        </div>
      </main>
    );
  }

  const activeTier =
    event.tiers.find((t) => t.id === selectedTierId) || event.tiers[0];
  const allPhotos = Array.from(
    new Set([event.cover_image, ...(event.gallery_images || [])].filter(Boolean))
  );
  const activeHeroPhoto = allPhotos[activePhotoIndex] || event.cover_image;
  const minPrice =
    event.tiers.length > 0
      ? Math.min(...event.tiers.map((t) => t.price_ngn))
      : 0;
  const subtotal = (activeTier?.price_ngn || 0) * quantity;
  const serviceFee = calculateServiceFee(subtotal);
  const total = subtotal + serviceFee;

  return (
    <main>
      {/* Eventbux-Inspired Rounded Full-Bleed Hero Card with Floating Date & Time Card */}
      <section className="detail-hero-wrap">
        <div className="container">
          <div className="detail-hero-card">
            <div
              className="detail-hero-card-bg"
              style={{ backgroundImage: `url('${event.cover_image}')` }}
            />
            <div className="detail-hero-card-scrim" />

            <div style={{ position: "relative", zIndex: 2, marginBottom: 24, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <Link href="/discover" className="btn btn-outline-dark btn-sm">
                Back to Discover
              </Link>
              <span className="badge badge-blue">
                {event.vibe} · {event.city}
              </span>
            </div>

            <div className="detail-hero-card-inner">
              <div>
                <div
                  className="detail-hero-poster"
                  style={{ cursor: activeHeroPhoto ? "zoom-in" : undefined }}
                  onClick={() => activeHeroPhoto && setLightboxUrl(activeHeroPhoto)}
                >
                  <img src={activeHeroPhoto} alt={event.title} />
                </div>
                {allPhotos.length > 1 && (
                  <div className="event-poster-thumbs">
                    {allPhotos.map((photoUrl, idx) => (
                      <button
                        key={photoUrl}
                        type="button"
                        aria-label={`View photo ${idx + 1}`}
                        className={`event-poster-thumb-btn ${idx === activePhotoIndex ? "active" : ""}`}
                        onClick={() => setActivePhotoIndex(idx)}
                      >
                        <img src={photoUrl} alt={`${event.title} photo ${idx + 1}`} />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h1 style={{ fontSize: "clamp(30px, 4.2vw, 46px)", color: "#fff" }}>
                  {event.title}
                </h1>
                <p style={{ fontSize: 14, color: "#9ec0ff", fontWeight: 600, marginTop: 8 }}>
                  By {event.organization_name || event.organizer_name}
                </p>
                {event.performers && event.performers.length > 0 && (
                  <div style={{ fontSize: 13, color: "#cfe0ff", fontWeight: 600, marginTop: 6 }}>
                    Featuring: {event.performers.join(", ")}
                  </div>
                )}
                <p style={{ fontSize: 15, color: "#d5e0f5", marginTop: 12, maxWidth: 620, lineHeight: 1.65 }}>
                  {event.tagline}
                </p>
                <div style={{ marginTop: 18, fontSize: 13, color: "#dce6f7", fontWeight: 600 }}>
                  {/^coming\s*soon/i.test(event.venue || "")
                    ? "Venue: Coming Soon"
                    : `${event.venue} · ${event.address || `${event.venue}, ${event.city}`}`}
                </div>
              </div>

              <div className="detail-quick-card">
                <div style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--nse-blue)" }}>
                  Date &amp; Time
                </div>
                <div style={{ fontWeight: 800, fontSize: 16, marginTop: 4 }}>
                  {formatEventDate(event.event_date)}
                </div>
                <div style={{ fontSize: 13, color: "var(--nse-slate)", marginTop: 2 }}>
                  {isComingSoonDate(event.event_date)
                    ? "Time: Coming Soon"
                    : `Starts ${formatEventTime(event.event_date)} · Doors ${event.doors_open}`}
                </div>

                <div
                  style={{
                    marginTop: 14,
                    paddingTop: 14,
                    borderTop: "1px solid var(--nse-border-light)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    marginBottom: 14,
                  }}
                >
                  <span style={{ fontSize: 12, color: "var(--nse-slate)", fontWeight: 600 }}>
                    {minPrice === 0 ? "Entry" : "Passes From"}
                  </span>
                  <span className="mono" style={{ fontSize: 20, fontWeight: 800, color: "var(--nse-ink)" }}>
                    {minPrice === 0 ? "FREE" : formatNaira(minPrice)}
                  </span>
                </div>

                <a href="#ticket-checkout" className="btn btn-primary btn-full">
                  {minPrice === 0 ? "Claim Free Pass" : "Book Now"}
                </a>

                {allPhotos.length > 1 && (
              <div className="panel" data-reveal="">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--nse-blue)", fontWeight: 800, letterSpacing: "0.06em" }}>
                      Visual Highlights
                    </div>
                    <h2 style={{ fontSize: 22, marginTop: 2 }}>
                      Event Photo Gallery ({allPhotos.length})
                    </h2>
                  </div>
                  <span style={{ fontSize: 12, color: "var(--nse-slate-light)" }}>
                    Tap any photo to expand
                  </span>
                </div>
                <div className="event-gallery-grid">
                  {allPhotos.map((photoUrl, idx) => (
                    <button
                      key={photoUrl}
                      type="button"
                      className="event-gallery-tile"
                      onClick={() => {
                        setActivePhotoIndex(idx);
                        setLightboxUrl(photoUrl);
                      }}
                    >
                      <img src={photoUrl} alt={`${event.title} gallery photo ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {event.merch && event.merch.length > 0 && (
                  <Link
                    href={`/merch?event=${encodeURIComponent(event.slug)}`}
                    className="btn btn-black btn-full btn-sm"
                    style={{ marginTop: 8 }}
                  >
                    Shop Event Merch ({formatNaira(Math.min(...event.merch.map((m) => m.price_ngn)))})
                  </Link>
                )}

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>
                  <button type="button" onClick={handleToggleSave} className="btn btn-outline btn-sm">
                    {event.saved ? "Saved" : "Save"}
                  </button>
                  <button type="button" onClick={handleShare} className="btn btn-outline btn-sm">
                    Share Link
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 28 }}>
        <div className="container detail-layout">
          {/* Left Column: Description, Highlights, Venue & Tags */}
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div className="panel" data-reveal="">
              <h2 style={{ fontSize: 22, marginBottom: 12 }}>Description</h2>
              <p style={{ fontSize: 15, color: "var(--nse-slate)", lineHeight: 1.78 }}>
                {event.description}
              </p>

              {event.performers && event.performers.length > 0 && (
                <div style={{ marginTop: 24 }}>
                  <h3 style={{ fontSize: 16, marginBottom: 10 }}>Performers &amp; Musicians</h3>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {event.performers.map((artist) => (
                      <span key={artist} className="badge badge-black">
                        {artist}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {event.highlights.length > 0 && (
                <div style={{ marginTop: 24 }}>
                  <h3 style={{ fontSize: 16, marginBottom: 12 }}>What&apos;s Included</h3>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                    {event.highlights.map((h, i) => (
                      <div
                        key={i}
                        style={{
                          padding: "11px 14px",
                          borderRadius: 10,
                          background: "var(--nse-alabaster)",
                          border: "1px solid var(--nse-border-light)",
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      >
                        {h}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ marginTop: 24, paddingTop: 18, borderTop: "1px solid var(--nse-border-light)" }}>
                <h3 style={{ fontSize: 15, marginBottom: 10 }}>Tags</h3>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <Link href={`/discover?vibe=${encodeURIComponent(event.vibe)}`} className="badge badge-blue">
                    {event.vibe}
                  </Link>
                  <Link href={`/discover?city=${encodeURIComponent(event.city)}`} className="badge badge-blue">
                    {event.city} Events
                  </Link>
                  <span className="badge badge-black">Instant QR Entry</span>
                  <span className="badge badge-success">Verified Event</span>
                </div>
              </div>
            </div>

            {allPhotos.length > 1 && (
              <div className="panel" data-reveal="">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--nse-blue)", fontWeight: 800, letterSpacing: "0.06em" }}>
                      Visual Highlights
                    </div>
                    <h2 style={{ fontSize: 22, marginTop: 2 }}>
                      Event Photo Gallery ({allPhotos.length})
                    </h2>
                  </div>
                  <span style={{ fontSize: 12, color: "var(--nse-slate-light)" }}>
                    Tap any photo to expand
                  </span>
                </div>
                <div className="event-gallery-grid">
                  {allPhotos.map((photoUrl, idx) => (
                    <button
                      key={photoUrl}
                      type="button"
                      className="event-gallery-tile"
                      onClick={() => {
                        setActivePhotoIndex(idx);
                        setLightboxUrl(photoUrl);
                      }}
                    >
                      <img src={photoUrl} alt={`${event.title} gallery photo ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {event.merch && event.merch.length > 0 && (
              <div className="panel" data-reveal="">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--nse-blue)", fontWeight: 800, letterSpacing: "0.06em" }}>
                      Official Event Merch
                    </div>
                    <h2 style={{ fontSize: 22, marginTop: 2 }}>
                      {event.title} Merch Drop
                    </h2>
                  </div>
                  <Link
                    href={`/merch?event=${encodeURIComponent(event.slug)}`}
                    className="btn btn-primary btn-sm"
                  >
                    Shop Official Merch
                  </Link>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {event.merch.map((m) => {
                    const thumbs =
                      m.variants.length > 0
                        ? m.variants.map((v) => ({ label: v.name, src: v.image }))
                        : m.images.map((src, i) => ({ label: `Photo ${i + 1}`, src }));
                    return (
                      <div
                        key={m.id}
                        className="merch-callout-row"
                        style={{
                          padding: 14,
                          borderRadius: 14,
                          background: "var(--nse-alabaster)",
                          border: "1px solid var(--nse-border-light)",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: "1 1 240px" }}>
                          <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                            {thumbs.slice(0, 2).map((th, i) => (
                              <img
                                key={i}
                                src={th.src}
                                alt={`${m.title} ${th.label}`}
                                style={{
                                  width: 64,
                                  height: 64,
                                  borderRadius: 10,
                                  objectFit: "contain",
                                  background: "#070a12",
                                  border: "1px solid rgba(11,15,25,0.12)",
                                }}
                              />
                            ))}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 800, fontSize: 16 }}>{m.title}</div>
                            <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 2 }}>
                              {m.variants.length > 0
                                ? `Colors: ${m.variants.map((v) => v.name).join(" / ")}`
                                : "Limited Edition"}
                              {" · "}
                              {m.remaining > 0 ? `${m.remaining} left` : "Sold Out"}
                            </div>
                            <div className="mono" style={{ fontSize: 15, fontWeight: 800, color: "var(--nse-blue)", marginTop: 4 }}>
                              {m.price_ngn === 0 ? "FREE" : formatNaira(m.price_ngn)}
                            </div>
                          </div>
                        </div>
                        <Link
                          href={`/merch?event=${encodeURIComponent(event.slug)}`}
                          className="btn btn-black btn-sm"
                        >
                          Order Merch
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="panel" data-reveal="" data-reveal-delay="1">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: 11, textTransform: "uppercase", color: "var(--nse-slate-light)", fontWeight: 700 }}>
                    Venue &amp; Organizer
                  </div>
                  <h3 style={{ fontSize: 19, marginTop: 2 }}>{event.venue}</h3>
                </div>
                {event.organizer_verified === 1 && (
                  <span className="badge badge-success">Verified No Stress Partner</span>
                )}
              </div>
              <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.65 }}>
                {event.address || `${event.venue}, ${event.city}`} · Hosted by{" "}
                <strong>{event.organization_name || event.organizer_name}</strong>.
              </p>
              <p style={{ fontSize: 13, color: "var(--nse-slate-light)", marginTop: 10 }}>
                Have your QR pass open on your phone (or printed) at the No Stress Express Lane. Need VIP table support?{" "}
                <Link href="/about#contact" style={{ color: "var(--nse-blue)", fontWeight: 700 }}>
                  Contact Concierge
                </Link>
                .
              </p>
            </div>
          </div>

          {/* Right Column: Sticky Paystack Ticket Selector */}
          <aside className="checkout-card" id="ticket-checkout">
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
                        {t.price_ngn === 0 ? "FREE" : formatNaira(t.price_ngn)}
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
                          {p}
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
              <span className="badge badge-blue" style={{ fontSize: 12 }}>
                1 Pass (Limit 1 per email / phone)
              </span>
            </div>

            <form onSubmit={handleStartPaystackCheckout}>
              <div className="form-group">
                <label className="form-label">Attendee Full Name</label>
                <input
                  className="input"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Your full name"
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
                <label className="form-label">WhatsApp / Phone Number (Required)</label>
                <input
                  className="input"
                  type="tel"
                  required
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="0814 000 0000"
                  id="checkout-buyer-phone"
                />
              </div>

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
                    {subtotal === 0 ? "FREE" : formatNaira(subtotal)}
                  </span>
                </div>
                {serviceFee > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                    <span style={{ color: "var(--nse-slate)" }}>No Stress Service Fee (5% capped)</span>
                    <span className="mono" style={{ fontWeight: 600 }}>
                      {formatNaira(serviceFee)}
                    </span>
                  </div>
                )}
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
                  <span>{total === 0 ? "Total" : "Total (NGN)"}</span>
                  <span className="mono" style={{ color: "var(--nse-blue)" }}>
                    {total === 0 ? "FREE" : formatNaira(total)}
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
                  ? total === 0
                    ? "Issuing Free QR Pass..."
                    : "Preparing Checkout..."
                  : total === 0
                  ? "Claim Free QR Pass"
                  : `Pay ${formatNaira(total)}`}
              </button>

              <div
                style={{
                  marginTop: 12,
                  textAlign: "center",
                  fontSize: 12,
                  color: "var(--nse-slate)",
                  lineHeight: 1.5,
                }}
              >
                {total === 0 ? "Free Registration · Instant QR Ticket" : "Bank Transfer Checkout · Verified QR Ticket"}
                <div style={{ marginTop: 4, fontSize: 11 }}>
                  By booking, you agree to our{" "}
                  <Link href="/legal#terms" style={{ color: "var(--nse-blue)", fontWeight: 700 }}>
                    Terms
                  </Link>{" "}
                  and{" "}
                  <Link href="/legal#privacy" style={{ color: "var(--nse-blue)", fontWeight: 700 }}>
                    Privacy Policy
                  </Link>
                  .
                </div>
              </div>
            </form>
          </aside>
        </div>
      </section>

      {/* Other Events You May Like */}
      {relatedEvents.length > 0 && (
        <section className="section section-white">
          <div className="container">
            <div className="section-header" data-reveal="">
              <div>
                <h2 className="section-title" style={{ fontSize: 24 }}>Other Events You May Like</h2>
              </div>
              <Link href="/discover" className="btn btn-outline btn-sm">
                Browse All
              </Link>
            </div>
            <div className="events-grid">
              {relatedEvents.map((ev, idx) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  revealDelay={((idx % 3) + 1) as 1 | 2 | 3}
                />
              ))}
            </div>
          </div>
        </section>
      )}
      {lightboxUrl && (
        <div className="modal-backdrop" onClick={() => setLightboxUrl(null)}>
          <div
            className="modal-card"
            style={{ maxWidth: 820, width: "100%", overflow: "hidden" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ fontWeight: 800, fontSize: 16 }}>
                {event.title} ({allPhotos.indexOf(lightboxUrl) + 1} / {allPhotos.length})
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setLightboxUrl(null)}
                aria-label="Close photo preview"
              >
                Close
              </button>
            </div>
            <div style={{ background: "#070a12", display: "flex", justifyContent: "center", alignItems: "center", maxHeight: "75vh" }}>
              <img
                src={lightboxUrl}
                alt={event.title}
                style={{ width: "100%", maxHeight: "75vh", objectFit: "contain", display: "block" }}
              />
            </div>
            {allPhotos.length > 1 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px 18px",
                  background: "var(--nse-white)",
                }}
              >
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    const cur = Math.max(0, allPhotos.indexOf(lightboxUrl));
                    const prevIdx = (cur - 1 + allPhotos.length) % allPhotos.length;
                    setActivePhotoIndex(prevIdx);
                    setLightboxUrl(allPhotos[prevIdx]);
                  }}
                >
                  Previous Photo
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const cur = Math.max(0, allPhotos.indexOf(lightboxUrl));
                    const nextIdx = (cur + 1) % allPhotos.length;
                    setActivePhotoIndex(nextIdx);
                    setLightboxUrl(allPhotos[nextIdx]);
                  }}
                >
                  Next Photo
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
