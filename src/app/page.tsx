"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Dices,
  Heart,
  MapPin,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Mail,
  Send,
  PhoneCall,
  X,
} from "lucide-react";
import {
  EVENT_VIBES,
  formatEventDate,
  formatEventTime,
  formatNaira,
} from "@/lib/format";
import { useAuth } from "@/components/AuthContext";

interface EventCatalogItem {
  id: number;
  slug: string;
  title: string;
  tagline: string;
  vibe: string;
  city: string;
  venue: string;
  event_date: string;
  doors_open: string;
  cover_image: string;
  featured: number;
  min_price_ngn: number;
  remaining_tickets: number;
  saved: boolean;
}

function HomeContent() {
  const searchParams = useSearchParams();
  const { user, openAuthModal, pushToast } = useAuth();

  const [events, setEvents] = useState<EventCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [vibe, setVibe] = useState<string>(searchParams.get("vibe") || "All");
  const [city, setCity] = useState<string>("All Cities");
  const [query, setQuery] = useState<string>("");

  // Countdown timer state
  const [countdown, setCountdown] = useState({ days: "18", hours: "07", mins: "42", secs: "19" });

  // Surprise Me modal
  const [surpriseOpen, setSurpriseOpen] = useState(false);
  const [surprisePick, setSurprisePick] = useState<EventCatalogItem | null>(null);

  // Newsletter state
  const [nlName, setNlName] = useState("");
  const [nlEmail, setNlEmail] = useState("");
  const [nlVibe, setNlVibe] = useState("All Vibes");
  const [nlBusy, setNlBusy] = useState(false);
  const [nlMessage, setNlMessage] = useState("");

  // Contact form state
  const [ctName, setCtName] = useState("");
  const [ctEmail, setCtEmail] = useState("");
  const [ctPhone, setCtPhone] = useState("");
  const [ctSubject, setCtSubject] = useState("VIP Table / Event Inquiry");
  const [ctMessage, setCtMessage] = useState("");
  const [ctBusy, setCtBusy] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (vibe !== "All") params.set("vibe", vibe);
      if (city !== "All Cities") params.set("city", city);
      if (query.trim()) params.set("q", query.trim());

      const res = await fetch(`/api/events?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events || []);
      }
    } finally {
      setLoading(false);
    }
  }, [vibe, city, query]);

  useEffect(() => {
    const paramVibe = searchParams.get("vibe");
    if (paramVibe) setVibe(paramVibe);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEvents();
    }, 140);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  // Live countdown to flagship event
  useEffect(() => {
    const flagship = events.find((e) => e.featured === 1) || events[0];
    const targetMs = flagship
      ? new Date(flagship.event_date).getTime()
      : Date.now() + 18 * 86400 * 1000;

    const update = () => {
      const diff = Math.max(0, targetMs - Date.now());
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / (1000 * 60)) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setCountdown({
        days: String(d).padStart(2, "0"),
        hours: String(h).padStart(2, "0"),
        mins: String(m).padStart(2, "0"),
        secs: String(s).padStart(2, "0"),
      });
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [events]);

  async function toggleSave(slug: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      openAuthModal("login");
      return;
    }
    const res = await fetch(`/api/events/${slug}/save`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setEvents((prev) =>
        prev.map((ev) => (ev.slug === slug ? { ...ev, saved: data.saved } : ev))
      );
      pushToast(data.saved ? "Saved to your wishlist!" : "Removed from wishlist.");
    }
  }

  function handleOpenSurprise() {
    if (events.length === 0) return;
    const pick = events[Math.floor(Math.random() * events.length)];
    setSurprisePick(pick);
    setSurpriseOpen(true);
  }

  function spinAnotherSurprise() {
    if (events.length === 0) return;
    const pool = events.length > 1 ? events.filter((e) => e.id !== surprisePick?.id) : events;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setSurprisePick(pick);
  }

  async function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNlBusy(true);
    setNlMessage("");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nlName || user?.name || "",
          email: nlEmail,
          favorite_vibe: nlVibe,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || "Could not subscribe.", "error");
        return;
      }
      setNlMessage(data.message);
      setNlEmail("");
      setNlName("");
      pushToast("Subscribed to No Stress Insider!");
    } finally {
      setNlBusy(false);
    }
  }

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCtBusy(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ctName || user?.name || "",
          email: ctEmail || user?.email || "",
          phone: ctPhone || user?.phone || "",
          channel: "web_form",
          subject: ctSubject,
          message: ctMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || "Failed to send message.", "error");
        return;
      }
      pushToast(data.message);
      setCtMessage("");
    } finally {
      setCtBusy(false);
    }
  }

  const flagship = events.find((e) => e.featured === 1) || events[0];
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "2348091112233";

  return (
    <main>
      {/* ==================== HERO SECTION ==================== */}
      <section className="hero">
        <div
          className="hero-bg"
          style={{
            backgroundImage: `url('${flagship?.cover_image || "/images/hero-concert.jpg"}')`,
          }}
        />
        <div className="hero-scrim" />
        <div className="container hero-grid">
          <div>
            <div className="eyebrow">Lagos · Abuja · Port Harcourt</div>
            <h1>
              Live Nights.
              <br />
              Zero Stress.
            </h1>
            <p className="hero-sub">
              Discover flagship concerts, rooftop Amapiano, comedy nights, and curated VIP lounges.
              Check out seamlessly in seconds with Paystack and walk straight in with your instant QR pass.
            </p>

            <div className="hero-search-row">
              <div className="search-box">
                <Search size={18} color="var(--nse-slate-light)" />
                <input
                  id="hero-event-search"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search events, venues, cities, or vibes..."
                />
              </div>
              <button
                type="button"
                onClick={handleOpenSurprise}
                className="btn btn-primary btn-lg"
                id="surprise-me-btn"
              >
                <Dices size={18} />
                Surprise Me
              </button>
            </div>

            <div className="hero-trust-strip">
              <span className="hero-trust-item">
                <CheckCircle2 size={15} color="#4d8eff" /> Automated Paystack (Card · Transfer · USSD)
              </span>
              <span className="hero-trust-item">
                <CheckCircle2 size={15} color="#4d8eff" /> Instant Scannable QR E-Tickets
              </span>
              <span className="hero-trust-item">
                <CheckCircle2 size={15} color="#4d8eff" /> Transparent NGN Pricing
              </span>
            </div>
          </div>

          {/* Flagship Countdown Feature Card */}
          <aside className="flagship-card">
            <div className="flagship-media">
              <img
                src={flagship?.cover_image || "/images/hero-concert.jpg"}
                alt={flagship?.title || "Blue Wave Festival 2026"}
              />
              <span className="flagship-media-badge">Flagship Experience</span>
            </div>
            <div className="flagship-body">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: 12,
                  marginBottom: 6,
                }}
              >
                <span className="mono" style={{ color: "#6ba4ff", fontWeight: 700 }}>
                  {flagship ? formatEventDate(flagship.event_date) : "Upcoming"}
                </span>
                <span style={{ color: "var(--nse-muted-dark)" }}>
                  {flagship ? `${flagship.venue}, ${flagship.city}` : "Victoria Island, Lagos"}
                </span>
              </div>

              <h2 style={{ fontSize: 22, color: "#fff" }}>
                {flagship?.title || "Blue Wave Festival 2026"}
              </h2>
              <p style={{ fontSize: 13, color: "var(--nse-muted-dark)", marginTop: 4 }}>
                {flagship?.tagline || "12+ Headliners · Express QR Gates · Curated Food Village"}
              </p>

              <div className="countdown-grid">
                <div className="countdown-cell">
                  <div className="countdown-val">{countdown.days}</div>
                  <div className="countdown-label">Days</div>
                </div>
                <div className="countdown-cell">
                  <div className="countdown-val">{countdown.hours}</div>
                  <div className="countdown-label">Hours</div>
                </div>
                <div className="countdown-cell">
                  <div className="countdown-val">{countdown.mins}</div>
                  <div className="countdown-label">Mins</div>
                </div>
                <div className="countdown-cell">
                  <div className="countdown-val accent">{countdown.secs}</div>
                  <div className="countdown-label">Secs</div>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingTop: 14,
                  borderTop: "1px solid var(--nse-border-dark)",
                }}
              >
                <div>
                  <div style={{ fontSize: 11, color: "var(--nse-muted-dark)", textTransform: "uppercase", fontWeight: 700 }}>
                    Starting From
                  </div>
                  <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: "#fff" }}>
                    {formatNaira(flagship?.min_price_ngn || 15000)}
                  </div>
                </div>
                <Link
                  href={`/events/${flagship?.slug || "blue-wave-festival-lagos"}`}
                  className="btn btn-white"
                  id="hero-flagship-book-btn"
                >
                  Grab Pass <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* ==================== VIBE DISCOVERY & CATALOG ==================== */}
      <section className="section" id="discover">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Curated Upcoming Nights</h2>
              <p className="section-sub">
                Filter by vibe or city — every pass includes instant QR gate delivery.
              </p>
            </div>
          </div>

          <div className="filter-bar">
            <div className="vibe-pills">
              {["All", ...EVENT_VIBES].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVibe(v)}
                  className={`vibe-pill ${vibe === v ? "active" : ""}`}
                >
                  {v === "All" ? "All Vibes" : v}
                </button>
              ))}
            </div>

            <select
              className="city-select"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="Filter by city"
            >
              <option value="All Cities">All Cities</option>
              <option value="Lagos">Lagos</option>
              <option value="Abuja">Abuja</option>
              <option value="Port Harcourt">Port Harcourt</option>
            </select>
          </div>

          {loading ? (
            <div className="panel" style={{ textAlign: "center", padding: 48, color: "var(--nse-slate)" }}>
              Loading curated experiences...
            </div>
          ) : events.length === 0 ? (
            <div className="panel" style={{ textAlign: "center", padding: 48 }}>
              <h3 style={{ fontSize: 20, marginBottom: 8 }}>No events match that filter yet</h3>
              <p style={{ color: "var(--nse-slate)", marginBottom: 16 }}>
                Try clearing your search or switching back to All Vibes.
              </p>
              <button
                type="button"
                className="btn btn-black btn-sm"
                onClick={() => {
                  setVibe("All");
                  setCity("All Cities");
                  setQuery("");
                }}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="events-grid">
              {events.map((ev) => (
                <article key={ev.id} className="event-card">
                  <Link href={`/events/${ev.slug}`} className="event-thumb">
                    <img src={ev.cover_image} alt={ev.title} />
                    <div className="event-thumb-top">
                      <span className="badge-vibe">{ev.vibe}</span>
                      <button
                        type="button"
                        onClick={(e) => toggleSave(ev.slug, e)}
                        className={`save-heart-btn ${ev.saved ? "saved" : ""}`}
                        aria-label={ev.saved ? "Unsave event" : "Save event"}
                      >
                        <Heart size={16} fill={ev.saved ? "currentColor" : "none"} />
                      </button>
                    </div>
                  </Link>

                  <div className="event-body">
                    <div className="event-date-row">
                      <span className="mono">
                        {formatEventDate(ev.event_date)} · {formatEventTime(ev.event_date)}
                      </span>
                      <span style={{ color: "var(--nse-slate-light)" }}>{ev.city}</span>
                    </div>

                    <Link href={`/events/${ev.slug}`}>
                      <h3 className="event-title">{ev.title}</h3>
                    </Link>

                    <div className="event-venue">
                      <MapPin size={14} />
                      <span>{ev.venue}</span>
                    </div>

                    <div className="event-footer">
                      <div>
                        <div className="price-label">Starting From</div>
                        <div className="price-value">{formatNaira(ev.min_price_ngn)}</div>
                      </div>
                      <Link href={`/events/${ev.slug}`} className="btn btn-primary btn-sm">
                        Get Tickets
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ==================== 3-STEP EXPERIENCE BAND ==================== */}
      <section className="section section-white">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">How No Stress Ticketing Works</h2>
              <p className="section-sub">
                Built so you spend your energy on the dancefloor, not at the checkout screen.
              </p>
            </div>
            <Link href="/organizer" className="btn btn-outline">
              Hosting an Event? Open Organizer Studio <ArrowRight size={15} />
            </Link>
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-num">01</div>
              <h3 style={{ fontSize: 19, marginBottom: 8 }}>Discover by Mood</h3>
              <p style={{ fontSize: 14, color: "var(--nse-slate)" }}>
                Browse concerts, comedy, beach cabanas, and galas—or tap <strong>Surprise Me</strong> when your crew wants instant inspiration.
              </p>
            </div>
            <div className="step-card">
              <div className="step-num">02</div>
              <h3 style={{ fontSize: 19, marginBottom: 8 }}>Automated Paystack Checkout</h3>
              <p style={{ fontSize: 14, color: "var(--nse-slate)" }}>
                Pay in NGN via Card, Bank Transfer, or USSD with transparent capped fees and automated webhook confirmation.
              </p>
            </div>
            <div className="step-card">
              <div className="step-num">03</div>
              <h3 style={{ fontSize: 19, marginBottom: 8 }}>Instant Scannable QR Pass</h3>
              <p style={{ fontSize: 14, color: "var(--nse-slate)" }}>
                Your serialized QR pass lands immediately in your account wallet—flash your phone at the express gate and walk right in.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== NEWSLETTER + MULTI-CHANNEL CONTACT ==================== */}
      <section className="section section-dark" id="contact">
        <div className="container split-grid">
          {/* Newsletter VIP Club */}
          <div className="panel panel-dark">
            <div className="eyebrow">No Stress Insider</div>
            <h2 style={{ fontSize: 28, color: "#fff", marginBottom: 10 }}>
              Early-Bird Drops &amp; Secret Guest Lists
            </h2>
            <p style={{ fontSize: 14, color: "var(--nse-muted-dark)", marginBottom: 20 }}>
              Subscribe to our weekly drop for presale codes, surprise Lagos &amp; Abuja pop-ups, and curated weekend guides.
            </p>

            <form onSubmit={handleNewsletterSubmit}>
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">First Name</label>
                  <input
                    className="input"
                    value={nlName}
                    onChange={(e) => setNlName(e.target.value)}
                    placeholder="Adaeze"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Preferred Vibe</label>
                  <select
                    className="select"
                    value={nlVibe}
                    onChange={(e) => setNlVibe(e.target.value)}
                  >
                    <option value="All Vibes">All Vibes</option>
                    {EVENT_VIBES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  className="input"
                  type="email"
                  required
                  value={nlEmail}
                  onChange={(e) => setNlEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <button type="submit" disabled={nlBusy} className="btn btn-primary btn-full btn-lg">
                <Mail size={16} />
                {nlBusy ? "Joining..." : "Join the VIP Insider List"}
              </button>

              {nlMessage && (
                <div
                  style={{
                    marginTop: 12,
                    padding: "10px 12px",
                    borderRadius: 10,
                    background: "rgba(19, 91, 236, 0.22)",
                    color: "#b7d3ff",
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {nlMessage}
                </div>
              )}
            </form>
          </div>

          {/* Multi-Channel Contact */}
          <div className="panel">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 10,
              }}
            >
              <span className="badge badge-blue">24/7 Multi-Channel Contact</span>
              <span style={{ fontSize: 12, color: "var(--nse-slate)", fontWeight: 600 }}>
                Web Form · WhatsApp · Email · Phone
              </span>
            </div>

            <h2 style={{ fontSize: 28, color: "var(--nse-ink)", marginBottom: 8 }}>
              Reach No Stress Concierge
            </h2>
            <p style={{ fontSize: 14, color: "var(--nse-slate)", marginBottom: 18 }}>
              Reserving VVIP tables, asking about tickets, or onboarding as an event organizer? Send a note straight to our Admin Inbox or chat on WhatsApp.
            </p>

            <form onSubmit={handleContactSubmit}>
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input
                    className="input"
                    required
                    value={ctName}
                    onChange={(e) => setCtName(e.target.value)}
                    placeholder={user?.name || "Your full name"}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input
                    className="input"
                    type="email"
                    required
                    value={ctEmail}
                    onChange={(e) => setCtEmail(e.target.value)}
                    placeholder={user?.email || "you@example.com"}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Phone / WhatsApp</label>
                  <input
                    className="input"
                    value={ctPhone}
                    onChange={(e) => setCtPhone(e.target.value)}
                    placeholder="+234 809 000 0000"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Topic</label>
                  <select
                    className="select"
                    value={ctSubject}
                    onChange={(e) => setCtSubject(e.target.value)}
                  >
                    <option value="VIP Table / Event Inquiry">VIP Table / Event Inquiry</option>
                    <option value="Ticket & Paystack Support">Ticket &amp; Paystack Support</option>
                    <option value="Organizer Onboarding">Organizer Onboarding</option>
                    <option value="Brand Sponsorship">Brand Sponsorship</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Message</label>
                <textarea
                  className="textarea"
                  rows={3}
                  required
                  value={ctMessage}
                  onChange={(e) => setCtMessage(e.target.value)}
                  placeholder="How can our team make your experience effortless?"
                />
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="submit" disabled={ctBusy} className="btn btn-black" style={{ flex: 1 }}>
                  <Send size={15} />
                  {ctBusy ? "Sending..." : "Send to Concierge"}
                </button>
                <a
                  href={`https://wa.me/${whatsappNumber}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline"
                  style={{ flex: 1 }}
                >
                  <PhoneCall size={15} />
                  Chat on WhatsApp
                </a>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* ==================== SURPRISE ME VIBE ROULETTE MODAL ==================== */}
      {surpriseOpen && surprisePick && (
        <div className="modal-backdrop" onClick={() => setSurpriseOpen(false)}>
          <div className="modal-card modal-card-dark" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Sparkles size={16} color="#6ba4ff" />
                <span style={{ fontWeight: 800, fontSize: 15 }}>No Stress Vibe Roulette</span>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setSurpriseOpen(false)}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: "center" }}>
              <div
                style={{
                  height: 170,
                  borderRadius: 14,
                  overflow: "hidden",
                  marginBottom: 16,
                  border: "1px solid var(--nse-border-dark)",
                }}
              >
                <img
                  src={surprisePick.cover_image}
                  alt={surprisePick.title}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
              <span className="badge badge-blue" style={{ marginBottom: 10 }}>
                {surprisePick.vibe} · {surprisePick.city}
              </span>
              <h3 style={{ fontSize: 24, color: "#fff", marginBottom: 6 }}>
                {surprisePick.title}
              </h3>
              <p style={{ fontSize: 13, color: "var(--nse-muted-dark)", marginBottom: 18 }}>
                {surprisePick.venue} · {formatEventDate(surprisePick.event_date)} · From{" "}
                <strong style={{ color: "#fff" }}>{formatNaira(surprisePick.min_price_ngn)}</strong>
              </p>

              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  onClick={spinAnotherSurprise}
                  className="btn btn-outline-dark"
                  style={{ flex: 1 }}
                >
                  <Dices size={15} /> Spin Again
                </button>
                <Link
                  href={`/events/${surprisePick.slug}`}
                  onClick={() => setSurpriseOpen(false)}
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                >
                  Book This Night <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="container" style={{ padding: 60 }}>Loading No Stress Entertainment...</div>}>
      <HomeContent />
    </Suspense>
  );
}
