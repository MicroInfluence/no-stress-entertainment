"use client";

import React, { useEffect, useState } from "react";
import { COMING_SOON_DATE, EVENT_VIBES, isComingSoonDate } from "@/lib/format";
import { NIGERIA_CITIES } from "@/lib/site";
import { CoverImageUpload } from "./CoverImageUpload";
import { GalleryImagesUpload } from "./GalleryImagesUpload";

interface TierFormRow {
  id?: number;
  name: string;
  description: string;
  price_ngn: string;
  quantity_total: string;
  quantity_sold?: number;
  perksText: string;
}

interface EventEditorModalProps {
  slug: string | null;
  mode: "admin" | "organizer";
  usePendingDraft?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function EventEditorModal({
  slug,
  mode,
  usePendingDraft = false,
  onClose,
  onSaved,
}: EventEditorModalProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [hasPendingRevision, setHasPendingRevision] = useState(false);

  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [vibe, setVibe] = useState<string>(EVENT_VIBES[0]);
  const [city, setCity] = useState<string>("Lagos");
  const [comingSoon, setComingSoon] = useState(false);
  const [venue, setVenue] = useState("");
  const [address, setAddress] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [doorsOpen, setDoorsOpen] = useState("6:00 PM");
  const [coverImage, setCoverImage] = useState("");
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [performersText, setPerformersText] = useState("");
  const [highlightsText, setHighlightsText] = useState("");
  const [status, setStatus] = useState("published");
  const [featured, setFeatured] = useState(false);
  const [tiers, setTiers] = useState<TierFormRow[]>([]);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setSaving(false);
    setError("");

    fetch(`/api/events/${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const ev = data?.event;
        if (!ev) {
          setError(data?.error || "Could not load event details.");
          setLoading(false);
          return;
        }

        const pending = ev.pending_changes || null;
        setHasPendingRevision(Boolean(pending));
        const source = (usePendingDraft || mode === "organizer") && pending ? pending : ev;

        setTitle(String(source.title || ev.title || ""));
        setTagline(String(source.tagline ?? ev.tagline ?? ""));
        setDescription(String(source.description ?? ev.description ?? ""));
        setVibe(String(source.vibe || ev.vibe || EVENT_VIBES[0]));
        setCity(String(source.city || ev.city || "Lagos"));
        const rawDateStr = String(source.event_date || ev.event_date || "");
        const rawVenueStr = String(source.venue || ev.venue || "");
        const detectedComingSoon =
          isComingSoonDate(rawDateStr) || /^coming\s*soon/i.test(rawVenueStr);
        setComingSoon(detectedComingSoon);
        setVenue(detectedComingSoon ? "" : rawVenueStr);
        setAddress(
          detectedComingSoon ? "" : String(source.address ?? ev.address ?? "")
        );
        setEventDate(detectedComingSoon ? "" : toDatetimeLocalValue(rawDateStr));
        setDoorsOpen(
          detectedComingSoon ? "6:00 PM" : String(source.doors_open || ev.doors_open || "6:00 PM")
        );
        setCoverImage(String(source.cover_image || ev.cover_image || ""));
        const gal = Array.isArray(source.gallery_images)
          ? source.gallery_images.map(String)
          : Array.isArray(ev.gallery_images)
          ? ev.gallery_images.map(String)
          : [];
        setGalleryImages(gal);

        const perf = Array.isArray(source.performers)
          ? source.performers.map(String)
          : Array.isArray(ev.performers)
          ? ev.performers.map(String)
          : [];
        setPerformersText(perf.join(", "));

        const hl = Array.isArray(source.highlights)
          ? source.highlights
          : Array.isArray(ev.highlights)
          ? ev.highlights
          : [];
        setHighlightsText(hl.join("\n"));

        setStatus(String(ev.status || "published"));
        setFeatured(Number(ev.featured) === 1);

        const liveTierMap = new Map<number, number>();
        if (Array.isArray(ev.tiers)) {
          for (const t of ev.tiers) {
            liveTierMap.set(Number(t.id), Number(t.quantity_sold || 0));
          }
        }

        const sourceTiers =
          Array.isArray(source.tiers) && source.tiers.length > 0
            ? source.tiers
            : Array.isArray(ev.tiers)
            ? ev.tiers
            : [];

        setTiers(
          sourceTiers.map((t: Record<string, unknown>) => {
            const tid = t.id ? Number(t.id) : undefined;
            const perks = Array.isArray(t.perks) ? t.perks.map(String) : [];
            return {
              id: tid,
              name: String(t.name || ""),
              description: String(t.description || ""),
              price_ngn: String(Number(t.price_ngn ?? 0)),
              quantity_total: String(Number(t.quantity_total ?? 100)),
              quantity_sold: tid ? liveTierMap.get(tid) ?? Number(t.quantity_sold || 0) : 0,
              perksText: perks.join(", "),
            };
          })
        );
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setError("Network error while loading event details.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [slug, mode, usePendingDraft]);

  if (!slug) return null;

  function updateTier(idx: number, field: keyof TierFormRow, val: string) {
    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, [field]: val } : t)));
  }

  function addTier() {
    setTiers((prev) => [
      ...prev,
      {
        name: "VIP Pass",
        description: "",
        price_ngn: "0",
        quantity_total: "100",
        quantity_sold: 0,
        perksText: "Instant QR Entry",
      },
    ]);
  }

  function removeNewTier(idx: number) {
    setTiers((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!slug) return;
    setSaving(true);
    setError("");

    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        tagline: tagline.trim(),
        description: description.trim(),
        vibe,
        city,
        coming_soon: comingSoon,
        venue: comingSoon ? "Coming Soon" : venue.trim(),
        address: comingSoon ? "Coming Soon" : address.trim(),
        event_date: comingSoon
          ? COMING_SOON_DATE
          : eventDate
          ? new Date(eventDate).toISOString()
          : undefined,
        doors_open: comingSoon ? "Coming Soon" : doorsOpen.trim(),
        cover_image: coverImage.trim(),
        gallery_images: galleryImages,
        performers: performersText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        highlights: highlightsText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        tiers: tiers.map((t) => ({
          id: t.id,
          name: t.name.trim() || "Standard Pass",
          description: t.description.trim(),
          price_ngn: Math.max(0, Math.round(Number(t.price_ngn) || 0)),
          quantity_total: Math.max(1, Math.round(Number(t.quantity_total) || 1)),
          perks: t.perksText
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean),
        })),
      };

      if (mode === "admin") {
        payload.status = status;
        payload.featured = featured;
        if (usePendingDraft) {
          payload.clear_pending = true;
        }
      }

      const res = await fetch(`/api/events/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const out = await res.json();
      if (!res.ok) {
        setError(out.error || "Could not save event changes.");
        return;
      }

      onSaved(
        out.message ||
          (mode === "admin"
            ? "Event details saved and published."
            : "Changes submitted for Admin review.")
      );
    } catch {
      setError("Network error while saving changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 780, width: "100%", maxHeight: "90vh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#8fb7ff" }}>
              {mode === "admin" ? "HQ Admin Editor" : "Organizer Change Request"}
            </div>
            <div style={{ fontWeight: 800, fontSize: 18, marginTop: 2 }}>
              {mode === "admin" ? "Edit Event Details" : "Propose Event Updates"}
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>

        <div className="modal-body">
          {mode === "organizer" && (
            <div
              style={{
                background: "rgba(19, 91, 236, 0.08)",
                border: "1px solid rgba(19, 91, 236, 0.25)",
                color: "var(--nse-ink)",
                borderRadius: 12,
                padding: "12px 14px",
                fontSize: 13,
                marginBottom: 16,
                lineHeight: 1.5,
              }}
            >
              <strong>Admin Review Required:</strong> Edits go to No Stress HQ for approval before going live. Your current published event stays active until approved.
              {hasPendingRevision && " (Editing your latest pending revision.)"}
            </div>
          )}

          {mode === "admin" && usePendingDraft && (
            <div
              style={{
                background: "rgba(19, 91, 236, 0.08)",
                border: "1px solid rgba(19, 91, 236, 0.25)",
                color: "var(--nse-ink)",
                borderRadius: 12,
                padding: "12px 14px",
                fontSize: 13,
                marginBottom: 16,
              }}
            >
              Pre-filled with the organizer&apos;s proposed changes. Saving applies these details directly and clears the review queue.
            </div>
          )}

          {error && (
            <div
              style={{
                background: "var(--nse-danger-bg)",
                color: "var(--nse-danger)",
                padding: "10px 12px",
                borderRadius: 10,
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 14,
              }}
            >
              {error}
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: "center", padding: 36, color: "var(--nse-slate)" }}>
              Loading event details...
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Event Title</label>
                <input
                  className="input"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Short Tagline</label>
                <input
                  className="input"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Vibe Category</label>
                  <select className="select" value={vibe} onChange={(e) => setVibe(e.target.value)}>
                    {EVENT_VIBES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                    {!EVENT_VIBES.includes(vibe as (typeof EVENT_VIBES)[number]) && vibe && (
                      <option value={vibe}>{vibe}</option>
                    )}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">City / State (Nigeria)</label>
                  <select className="select" value={city} onChange={(e) => setCity(e.target.value)}>
                    {NIGERIA_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    {!NIGERIA_CITIES.includes(city as (typeof NIGERIA_CITIES)[number]) && city && (
                      <option value={city}>{city}</option>
                    )}
                  </select>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: comingSoon
                    ? "rgba(19, 91, 236, 0.1)"
                    : "var(--nse-alabaster)",
                  border: comingSoon
                    ? "1px solid rgba(19, 91, 236, 0.35)"
                    : "1px solid var(--nse-border-light)",
                  marginBottom: 16,
                }}
              >
                <div style={{ fontSize: 13 }}>
                  <strong style={{ color: "var(--nse-ink)" }}>Coming Soon Mode</strong>
                  <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 2 }}>
                    {comingSoon
                      ? "Active: Date, time, and venue all display as Coming Soon."
                      : "Toggle on to show Coming Soon for date, time, and venue."}
                  </div>
                </div>
                <button
                  type="button"
                  className={comingSoon ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm"}
                  aria-pressed={comingSoon}
                  onClick={() => setComingSoon((prev) => !prev)}
                >
                  {comingSoon ? "Coming Soon: ON" : "Set to Coming Soon"}
                </button>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Venue Name</label>
                  <input
                    className="input"
                    required={!comingSoon}
                    disabled={comingSoon}
                    value={comingSoon ? "Coming Soon" : venue}
                    onChange={(e) => setVenue(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Address / Inquiry Line</label>
                  <input
                    className="input"
                    disabled={comingSoon}
                    value={comingSoon ? "Coming Soon" : address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Event Date &amp; Start Time</label>
                  {comingSoon ? (
                    <input className="input" disabled value="Coming Soon" readOnly />
                  ) : (
                    <input
                      className="input"
                      type="datetime-local"
                      required
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                    />
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">Doors Open</label>
                  <input
                    className="input"
                    disabled={comingSoon}
                    value={comingSoon ? "Coming Soon" : doorsOpen}
                    onChange={(e) => setDoorsOpen(e.target.value)}
                    placeholder="e.g. 6:00 PM"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Event Description</label>
                <textarea
                  className="textarea"
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Event Highlights (one per line)</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  placeholder="Headliner performance&#10;Instant QR Express Gate Entry"
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Performers / Musicians / DJs (Optional, comma-separated)
                </label>
                <input
                  className="input"
                  value={performersText}
                  onChange={(e) => setPerformersText(e.target.value)}
                  placeholder="e.g. Vickijazz, Live Band, DJ ..."
                />
              </div>

              <CoverImageUpload
                value={coverImage}
                onChange={setCoverImage}
                label="Event Cover Photo / Flyer"
              />

              <GalleryImagesUpload
                value={galleryImages}
                onChange={setGalleryImages}
              />

              {mode === "admin" && (
                <div className="form-row-2" style={{ alignItems: "center", marginBottom: 16 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Publication Status</label>
                    <select
                      className="select"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      <option value="published">Published (Live)</option>
                      <option value="pending">Pending Review</option>
                      <option value="suspended">Suspended / Paused</option>
                    </select>
                  </div>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      fontWeight: 700,
                      fontSize: 13,
                      marginTop: 18,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={featured}
                      onChange={(e) => setFeatured(e.target.checked)}
                    />
                    Feature as Homepage Spotlight
                  </label>
                </div>
              )}

              {/* Ticket Tiers Section */}
              <div
                style={{
                  borderTop: "1px solid var(--nse-border-light)",
                  paddingTop: 18,
                  marginTop: 18,
                  marginBottom: 18,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <h3 style={{ fontSize: 16 }}>Ticket Tiers</h3>
                  <button type="button" className="btn btn-outline btn-sm" onClick={addTier}>
                    Add Tier
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {tiers.map((t, idx) => (
                    <div
                      key={t.id ?? `new-${idx}`}
                      style={{
                        border: "1px solid var(--nse-border-light)",
                        borderRadius: 12,
                        padding: 14,
                        background: "var(--nse-alabaster)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 10,
                        }}
                      >
                        <strong style={{ fontSize: 13 }}>
                          Tier #{idx + 1} {t.id ? `(Sold: ${t.quantity_sold ?? 0})` : "(New)"}
                        </strong>
                        {!t.id && tiers.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => removeNewTier(idx)}
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="form-row-2">
                        <div className="form-group">
                          <label className="form-label">Tier Name</label>
                          <input
                            className="input"
                            required
                            value={t.name}
                            onChange={(e) => updateTier(idx, "name", e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Price (NGN, 0 = Free)</label>
                          <input
                            className="input"
                            type="number"
                            min={0}
                            required
                            value={t.price_ngn}
                            onChange={(e) => updateTier(idx, "price_ngn", e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-row-2">
                        <div className="form-group">
                          <label className="form-label">Total Capacity</label>
                          <input
                            className="input"
                            type="number"
                            min={Math.max(1, t.quantity_sold ?? 1)}
                            required
                            value={t.quantity_total}
                            onChange={(e) => updateTier(idx, "quantity_total", e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Perks (comma-separated)</label>
                          <input
                            className="input"
                            value={t.perksText}
                            onChange={(e) => updateTier(idx, "perksText", e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Tier Description</label>
                        <input
                          className="input"
                          value={t.description}
                          onChange={(e) => updateTier(idx, "description", e.target.value)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-outline" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn btn-primary">
                  {saving
                    ? "Saving..."
                    : mode === "admin"
                    ? "Save & Publish Details"
                    : "Submit for Admin Review"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
