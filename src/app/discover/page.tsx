"use client";

import React, { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  EVENT_VIBES,
  formatEventDate,
  formatNaira,
} from "@/lib/format";
import { useAuth } from "@/components/AuthContext";
import { EventCard, EventCardItem } from "@/components/EventCard";
import { NIGERIA_CITIES } from "@/lib/site";

interface DiscoverEventItem extends EventCardItem {
  doors_open: string;
  featured: number;
}

type SortOption = "soonest" | "featured" | "price_asc" | "price_desc";

function DiscoverContent() {
  const searchParams = useSearchParams();
  const { user, openAuthModal, pushToast } = useAuth();

  const [events, setEvents] = useState<DiscoverEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [vibe, setVibe] = useState<string>(searchParams.get("vibe") || "All");
  const [city, setCity] = useState<string>(searchParams.get("city") || "All Cities");
  const [query, setQuery] = useState<string>(searchParams.get("q") || "");
  const [sortBy, setSortBy] = useState<SortOption>("soonest");

  // Surprise Me modal
  const [surpriseOpen, setSurpriseOpen] = useState(false);
  const [surprisePick, setSurprisePick] = useState<DiscoverEventItem | null>(null);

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
    const paramCity = searchParams.get("city");
    const paramQuery = searchParams.get("q");
    if (paramVibe) setVibe(paramVibe);
    if (paramCity) setCity(paramCity);
    if (paramQuery !== null) setQuery(paramQuery);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEvents();
    }, 120);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  const sortedEvents = useMemo(() => {
    const list = [...events];
    const dateVal = (iso: string) => {
      const ms = new Date(iso).getTime();
      return Number.isNaN(ms) ? Number.MAX_SAFE_INTEGER : ms;
    };
    if (sortBy === "price_asc") {
      list.sort((a, b) => a.min_price_ngn - b.min_price_ngn);
    } else if (sortBy === "price_desc") {
      list.sort((a, b) => b.min_price_ngn - a.min_price_ngn);
    } else if (sortBy === "featured") {
      list.sort(
        (a, b) => b.featured - a.featured || dateVal(a.event_date) - dateVal(b.event_date)
      );
    } else {
      list.sort((a, b) => dateVal(a.event_date) - dateVal(b.event_date));
    }
    return list;
  }, [events, sortBy]);

  async function toggleSave(slug: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user || user.role !== "user") {
      openAuthModal("login");
      return;
    }
    const res = await fetch(`/api/events/${slug}/save`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setEvents((prev) =>
        prev.map((ev) => (ev.slug === slug ? { ...ev, saved: data.saved } : ev))
      );
      pushToast(data.saved ? "Saved to your wishlist." : "Removed from wishlist.");
    }
  }

  function handleOpenSurprise() {
    if (sortedEvents.length === 0) return;
    const pick = sortedEvents[Math.floor(Math.random() * sortedEvents.length)];
    setSurprisePick(pick);
    setSurpriseOpen(true);
  }

  function spinAnotherSurprise() {
    if (sortedEvents.length === 0) return;
    const pool =
      sortedEvents.length > 1
        ? sortedEvents.filter((e) => e.id !== surprisePick?.id)
        : sortedEvents;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setSurprisePick(pick);
  }

  const hasActiveFilters = vibe !== "All" || city !== "All Cities" || query.trim() !== "";

  return (
    <main>
      <section className="portal-header" style={{ paddingBottom: 74 }}>
        <div className="container">
          <div className="eyebrow">Discover Events &amp; Parties</div>
          <h1 style={{ fontSize: "clamp(30px, 4.2vw, 46px)", color: "#fff" }}>
            Upcoming Experiences
          </h1>
          <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, maxWidth: 600, fontSize: 15 }}>
            Pick your party, club night, concert, live music show, or VIP table. Book in seconds and get instant QR passes.
          </p>
        </div>
      </section>

      {/* Floating Filter Dock bridging header into catalog */}
      <div className="container hero-float-dock-wrap">
        <div className="hero-float-dock">
          <div className="dock-field">
            <label className="dock-label" htmlFor="discover-event-search">Search Anything</label>
            <input
              id="discover-event-search"
              className="dock-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Events, venues, artists, or cities..."
            />
          </div>

          <div className="dock-field">
            <label className="dock-label" htmlFor="discover-city">Location (Nigeria)</label>
            <select
              id="discover-city"
              className="dock-select"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            >
              <option value="All Cities">All Nigeria</option>
              {NIGERIA_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="dock-field">
            <label className="dock-label" htmlFor="discover-sort">Sort Order</label>
            <select
              id="discover-sort"
              className="dock-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <option value="soonest">Soonest Date</option>
              <option value="featured">Featured First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleOpenSurprise}
            disabled={sortedEvents.length === 0}
            className="btn btn-primary"
            style={{ height: 44, padding: "0 22px" }}
            id="surprise-me-btn"
          >
            Surprise Me
          </button>
        </div>
      </div>

      <section className="section" style={{ paddingTop: 28 }}>
        <div className="container">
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

            <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13, color: "var(--nse-slate)" }}>
              <span>
                {loading
                  ? "Loading..."
                  : `${sortedEvents.length} experience${sortedEvents.length === 1 ? "" : "s"}`}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setVibe("All");
                    setCity("All Cities");
                    setQuery("");
                  }}
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="panel" style={{ textAlign: "center", padding: 48, color: "var(--nse-slate)" }}>
              Loading curated experiences...
            </div>
          ) : sortedEvents.length === 0 ? (
            <div className="panel" style={{ textAlign: "center", padding: 48 }}>
              <h2 style={{ fontSize: 20, marginBottom: 8 }}>No events match that filter yet</h2>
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
              {sortedEvents.map((ev, idx) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  onToggleSave={toggleSave}
                  revealDelay={((idx % 3) + 1) as 1 | 2 | 3}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Surprise Me Vibe Roulette Modal */}
      {surpriseOpen && surprisePick && (
        <div className="modal-backdrop" onClick={() => setSurpriseOpen(false)}>
          <div className="modal-card modal-card-dark" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontWeight: 800, fontSize: 15 }}>No Stress Vibe Roulette</span>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setSurpriseOpen(false)}
                aria-label="Close"
              >
                Close
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: "center" }}>
              <div
                style={{
                  position: "relative",
                  height: 280,
                  borderRadius: 14,
                  overflow: "hidden",
                  marginBottom: 16,
                  background: "#070a12",
                  border: "1px solid var(--nse-border-dark)",
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: -16,
                    backgroundImage: `url('${surprisePick.cover_image}')`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    filter: "blur(18px) brightness(0.42)",
                  }}
                />
                <img
                  src={surprisePick.cover_image}
                  alt={surprisePick.title}
                  style={{
                    position: "relative",
                    zIndex: 1,
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    display: "block",
                  }}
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
                  Spin Again
                </button>
                <Link
                  href={`/events/${surprisePick.slug}`}
                  onClick={() => setSurpriseOpen(false)}
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                >
                  Book This Night
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense fallback={<div className="container" style={{ padding: 60 }}>Loading Discover...</div>}>
      <DiscoverContent />
    </Suspense>
  );
}
