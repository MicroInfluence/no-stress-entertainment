"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  EVENT_VIBES,
  formatEventDate,
  formatNaira,
} from "@/lib/format";
import { useAuth } from "@/components/AuthContext";
import { EventCard, EventCardItem } from "@/components/EventCard";
import { buildPortalUrl } from "@/lib/subdomains";

interface HomeEventItem extends EventCardItem {
  doors_open: string;
  featured: number;
}

const VIBE_BLURBS: Record<string, string> = {
  Parties: "House parties, weekend shutdowns, DJ takeovers, and all-night turn ups.",
  Clubs: "Premier club nights, resident DJs, bottle parades, and express door entry.",
  "Live Music": "Live bands, Afrobeats sessions, and intimate acoustic showcases.",
  Concerts: "Headline shows, stadium energy, and surprise guest performances.",
  VIP: "Private sections, bottle service tables, and concierge-hosted nights.",
};

export default function HomePage() {
  const { host, user, pushToast } = useAuth();

  const [events, setEvents] = useState<HomeEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [countdown, setCountdown] = useState({ days: "18", hours: "07", mins: "42", secs: "19" });

  // Newsletter state
  const [nlName, setNlName] = useState("");
  const [nlEmail, setNlEmail] = useState("");
  const [nlVibe, setNlVibe] = useState("All Vibes");
  const [nlBusy, setNlBusy] = useState(false);
  const [nlMessage, setNlMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function loadPreview() {
      try {
        const res = await fetch("/api/events", { cache: "no-store" });
        if (res.ok && active) {
          const data = await res.json();
          setEvents(data.events || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadPreview();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const flagship =
    events.find((e) => e.slug === "vickijazz-live-2") ||
    events.find((e) => e.featured === 1) ||
    events[0];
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
      pushToast("Subscribed to No Stress Insider.");
    } finally {
      setNlBusy(false);
    }
  }

  const flagship =
    events.find((e) => e.slug === "vickijazz-live-2") ||
    events.find((e) => e.featured === 1) ||
    events[0];
  const featuredPreview = events.slice(0, 3);

  return (
    <main>
      {/* ==================== HERO INTRO (MAINTAINED IMAGE STYLE) ==================== */}
      <section className="hero">
        <div
          className="hero-bg"
          style={{
            backgroundImage: `url('${flagship?.cover_image || "/images/event-vickijazz-live-2.jpg"}')`,
          }}
        />
        <div className="hero-scrim" />
        <div className="container hero-grid">
          <div>
            <div className="eyebrow">Nigeria</div>
            <h1>
              Live Nights.
              <br />
              Zero Stress.
            </h1>
            <p className="hero-sub">
              Nigeria&apos;s curated live-events firm and digital ticketing platform. Discover parties, club nights, live music, concerts, and VIP tables. Book in seconds and walk straight in with instant QR passes.
            </p>

            <div className="hero-search-row">
              <Link href="/discover" className="btn btn-primary btn-lg" id="home-explore-btn">
                Discover Events
              </Link>
              <Link href="/about" className="btn btn-outline-dark btn-lg" id="home-about-btn">
                How It Works
              </Link>
            </div>
          </div>

          {/* Flagship Countdown Feature Card */}
          <aside className="flagship-card">
            <div className="flagship-media">
              <div
                className="flagship-media-bg"
                style={{
                  backgroundImage: `url('${flagship?.cover_image || "/images/event-vickijazz-live-2.jpg"}')`,
                }}
                aria-hidden="true"
              />
              <img
                src={flagship?.cover_image || "/images/event-vickijazz-live-2.jpg"}
                alt={flagship?.title || "Vickijazz Live 2.0"}
                className="flagship-media-poster"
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
                  {flagship ? `${flagship.venue}, ${flagship.city}` : "Yenagoa, Bayelsa"}
                </span>
              </div>

              <h2 style={{ fontSize: 21, color: "#fff" }}>
                {flagship?.title || "Vickijazz Live 2.0"}
              </h2>
              <p style={{ fontSize: 13, color: "var(--nse-muted-dark)", marginTop: 4 }}>
                {flagship?.tagline || "Packaged by No Stress Ent. x Inimex Ent. Live concert experience in Bayelsa."}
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
                    {flagship?.min_price_ngn === 0 ? "Entry" : "Starting From"}
                  </div>
                  <div className="mono" style={{ fontSize: 19, fontWeight: 800, color: "#fff" }}>
                    {flagship ? (flagship.min_price_ngn === 0 ? "FREE" : formatNaira(flagship.min_price_ngn)) : "FREE"}
                  </div>
                </div>
                <Link
                  href={`/events/${flagship?.slug || "vickijazz-live-2"}`}
                  className="btn btn-white"
                  id="hero-flagship-book-btn"
                >
                  Grab Pass
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* ==================== FEATURED SPOTLIGHT ==================== */}
      <section className="section">
        <div className="container">
          <div className="section-header" data-reveal="">
            <div>
              <div className="eyebrow">Coming Up Next</div>
              <h2 className="section-title">Featured Nights</h2>
              <p className="section-sub">
                A curated preview of top upcoming experiences. Open Discover to browse the full catalog.
              </p>
            </div>
            <Link href="/discover" className="btn btn-black">
              View All Events
            </Link>
          </div>

          {loading ? (
            <div className="panel" style={{ textAlign: "center", padding: 40, color: "var(--nse-slate)" }}>
              Loading featured events...
            </div>
          ) : (
            <div className="events-grid">
              {featuredPreview.map((ev, idx) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  revealDelay={((idx % 3) + 1) as 1 | 2 | 3}
                  ctaLabel="View Event"
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ==================== PICK YOUR VIBE ==================== */}
      <section className="section section-white">
        <div className="container">
          <div className="section-header" data-reveal="">
            <div>
              <div className="eyebrow">Curated Categories</div>
              <h2 className="section-title">Choose Your Vibe</h2>
              <p className="section-sub">
                Jump straight into the parties, concerts, or lounges that match your night.
              </p>
            </div>
            <Link href="/about" className="btn btn-outline">
              About No Stress
            </Link>
          </div>

          <div className="vibe-cards-grid">
            {EVENT_VIBES.map((v, idx) => (
              <Link
                key={v}
                href={`/discover?vibe=${encodeURIComponent(v)}`}
                className="vibe-card"
                data-reveal=""
                data-reveal-delay={String((idx % 3) + 1)}
              >
                <span className="badge badge-blue" style={{ alignSelf: "flex-start", marginBottom: 10 }}>
                  {v}
                </span>
                <p style={{ fontSize: 13, color: "var(--nse-slate)", lineHeight: 1.55 }}>
                  {VIBE_BLURBS[v]}
                </p>
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--nse-blue)", marginTop: "auto", paddingTop: 12 }}>
                  Explore {v}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== NEWSLETTER & CONCIERGE CTA ==================== */}
      <section className="section section-dark" id="newsletter">
        <div className="container split-grid">
          <div className="panel panel-dark" data-reveal="">
            <div className="eyebrow">No Stress Insider</div>
            <h2 style={{ fontSize: 28, color: "#fff", marginBottom: 10 }}>
              Early-Bird Drops &amp; Secret Guest Lists
            </h2>
            <p style={{ fontSize: 14, color: "var(--nse-muted-dark)", marginBottom: 20 }}>
              Join our weekly drop for presale access, surprise pop-ups across Nigeria, and weekend lineups.
            </p>

            <form onSubmit={handleNewsletterSubmit}>
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">First Name</label>
                  <input
                    className="input"
                    value={nlName}
                    onChange={(e) => setNlName(e.target.value)}
                    placeholder="Your first name"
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

          <div
            className="panel"
            data-reveal=""
            data-reveal-delay="1"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 18 }}
          >
            <div>
              <span className="badge badge-blue" style={{ marginBottom: 12 }}>
                Concierge &amp; Organizers
              </span>
              <h2 style={{ fontSize: 28, color: "var(--nse-ink)", marginBottom: 10 }}>
                Need a VIP Table or Hosting an Event?
              </h2>
              <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.7 }}>
                Our concierge team handles custom group table packages, ticket support, and event sponsorships across Nigeria. Organizers can publish events and manage QR gate check-ins on our dedicated Organizer portal.
              </p>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/about#contact" className="btn btn-black" style={{ flex: 1 }}>
                Contact Concierge
              </Link>
              <a
                href={buildPortalUrl("organizer", host, "/")}
                className="btn btn-outline"
                style={{ flex: 1 }}
              >
                Organizer Portal
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
