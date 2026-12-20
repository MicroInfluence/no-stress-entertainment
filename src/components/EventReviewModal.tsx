"use client";

import React, { useEffect, useState } from "react";
import { formatEventDate, formatNaira } from "@/lib/format";

interface ReviewTier {
  id?: number;
  name: string;
  description?: string;
  price_ngn: number;
  quantity_total: number;
  perks?: string[];
}

interface PendingPayload {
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
  highlights?: string[];
  tiers?: ReviewTier[];
  submitted_at?: string;
  submitted_by?: string;
}

interface LiveEventDetail {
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
  status: string;
  organizer_name: string;
  organization_name: string;
  highlights: string[];
  tiers: ReviewTier[];
  pending_changes: PendingPayload | null;
}

interface EventReviewModalProps {
  slug: string | null;
  onClose: () => void;
  onReviewed: (message: string) => void;
  onEditBeforePublish: (slug: string, usePendingDraft: boolean) => void;
}

export function EventReviewModal({
  slug,
  onClose,
  onReviewed,
  onEditBeforePublish,
}: EventReviewModalProps) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [event, setEvent] = useState<LiveEventDetail | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setBusy(false);
    setError("");
    setReviewNote("");

    fetch(`/api/events/${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.event) {
          setEvent(data.event);
        } else {
          setError(data?.error || "Could not load event for review.");
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setError("Network error while loading review details.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (!slug) return null;

  async function handleDecision(action: "approve" | "reject") {
    if (!slug) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          review_action: action,
          review_note: action === "reject" ? reviewNote.trim() : "",
        }),
      });
      const out = await res.json();
      if (!res.ok) {
        setError(out.error || "Could not process review decision.");
        return;
      }
      onReviewed(out.message || "Review decision applied.");
    } catch {
      setError("Network error while submitting review.");
    } finally {
      setBusy(false);
    }
  }

  const pending = event?.pending_changes || null;

  const diffRows: Array<{ label: string; before: string; after: string }> = [];
  if (event && pending) {
    const compare = (label: string, before: string, after: string) => {
      if ((before || "").trim() !== (after || "").trim()) {
        diffRows.push({ label, before: before || "(empty)", after: after || "(empty)" });
      }
    };
    compare("Title", event.title, pending.title);
    compare("Tagline", event.tagline, pending.tagline);
    compare("Description", event.description, pending.description);
    compare("Vibe", event.vibe, pending.vibe);
    compare("City / State", event.city, pending.city);
    compare("Venue", event.venue, pending.venue);
    compare("Address", event.address, pending.address);
    compare("Event Date", formatEventDate(event.event_date), formatEventDate(pending.event_date));
    compare("Doors Open", event.doors_open, pending.doors_open);
    compare("Poster / Cover", event.cover_image, pending.cover_image);
    compare(
      "Gallery Photos",
      (event.gallery_images || []).join(" | "),
      (pending.gallery_images || []).join(" | ")
    );
    compare(
      "Performers / Musicians",
      (event.performers || []).join(", "),
      (pending.performers || []).join(", ")
    );
    compare(
      "Highlights",
      (event.highlights || []).join(" | "),
      (pending.highlights || []).join(" | ")
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 800, width: "100%", maxHeight: "90vh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#8fb7ff" }}>
              Admin Pre-Publish Review
            </div>
            <div style={{ fontWeight: 800, fontSize: 18, marginTop: 2 }}>
              {pending ? "Review Proposed Event Changes" : "Review New Event Submission"}
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>

        <div className="modal-body">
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

          {loading || !event ? (
            <div style={{ textAlign: "center", padding: 36, color: "var(--nse-slate)" }}>
              Loading submission details...
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: "var(--nse-alabaster)",
                  border: "1px solid var(--nse-border-light)",
                }}
              >
                <div>
                  <strong style={{ fontSize: 16 }}>{event.title}</strong>
                  <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 2 }}>
                    Organizer: {event.organization_name || event.organizer_name}
                    {pending?.submitted_by ? ` · Submitted by ${pending.submitted_by}` : ""}
                  </div>
                </div>
                <span className="badge badge-warning">
                  {pending ? "PENDING EDIT REVIEW" : "PENDING FIRST PUBLISH"}
                </span>
              </div>

              {pending ? (
                <>
                  <div>
                    <h3 style={{ fontSize: 15, marginBottom: 10 }}>
                      Changed Fields ({diffRows.length})
                    </h3>
                    {diffRows.length === 0 ? (
                      <div style={{ fontSize: 13, color: "var(--nse-slate)" }}>
                        Core text fields unchanged. Review ticket tiers below.
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {diffRows.map((row) => (
                          <div
                            key={row.label}
                            style={{
                              border: "1px solid var(--nse-border-light)",
                              borderRadius: 12,
                              padding: 12,
                              background: "#fff",
                            }}
                          >
                            <div style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", color: "var(--nse-blue)", marginBottom: 8 }}>
                              {row.label}
                            </div>
                            <div className="form-row-2">
                              <div
                                style={{
                                  padding: 10,
                                  borderRadius: 8,
                                  background: "#fff5f5",
                                  border: "1px solid #fecaca",
                                  fontSize: 13,
                                }}
                              >
                                <div style={{ fontSize: 10, fontWeight: 700, color: "#991b1b", marginBottom: 4 }}>
                                  CURRENT LIVE
                                </div>
                                <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                                  {row.before}
                                </div>
                              </div>
                              <div
                                style={{
                                  padding: 10,
                                  borderRadius: 8,
                                  background: "#f0fdf4",
                                  border: "1px solid #bbf7d0",
                                  fontSize: 13,
                                }}
                              >
                                <div style={{ fontSize: 10, fontWeight: 700, color: "#166534", marginBottom: 4 }}>
                                  PROPOSED UPDATE
                                </div>
                                <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                                  {row.after}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {pending.tiers && pending.tiers.length > 0 && (
                    <div>
                      <h3 style={{ fontSize: 15, marginBottom: 10 }}>Proposed Ticket Tiers</h3>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {pending.tiers.map((t, i) => (
                          <div
                            key={t.id ?? i}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: 8,
                              padding: "10px 12px",
                              borderRadius: 10,
                              background: "var(--nse-alabaster)",
                              border: "1px solid var(--nse-border-light)",
                              fontSize: 13,
                            }}
                          >
                            <div>
                              <strong>{t.name}</strong>
                              {t.description ? ` · ${t.description}` : ""}
                            </div>
                            <div className="mono" style={{ fontWeight: 700 }}>
                              {Number(t.price_ngn) === 0 ? "FREE" : formatNaira(Number(t.price_ngn))} · Cap {t.quantity_total}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div
                  style={{
                    border: "1px solid var(--nse-border-light)",
                    borderRadius: 12,
                    padding: 14,
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    fontSize: 13,
                  }}
                >
                  <div>
                    <strong>Venue &amp; Date:</strong> {event.venue}, {event.city} ·{" "}
                    {formatEventDate(event.event_date)} (Doors {event.doors_open})
                  </div>
                  <div>
                    <strong>Vibe:</strong> {event.vibe}
                  </div>
                  {event.performers && event.performers.length > 0 && (
                    <div>
                      <strong>Performers / Musicians:</strong> {event.performers.join(", ")}
                    </div>
                  )}
                  {event.gallery_images && event.gallery_images.length > 0 && (
                    <div>
                      <strong>Additional Gallery Photos ({event.gallery_images.length}):</strong>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                        {event.gallery_images.map((url, idx) => (
                          <img
                            key={url}
                            src={url}
                            alt={`Gallery ${idx + 1}`}
                            style={{
                              width: 56,
                              height: 56,
                              borderRadius: 8,
                              objectFit: "cover",
                              border: "1px solid var(--nse-border-light)",
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <strong>Tagline:</strong> {event.tagline || "(none)"}
                  </div>
                  <div>
                    <strong>Description:</strong> {event.description}
                  </div>
                  <div>
                    <strong>Ticket Tiers:</strong>{" "}
                    {event.tiers
                      .map(
                        (t) =>
                          `${t.name} (${
                            Number(t.price_ngn) === 0 ? "FREE" : formatNaira(Number(t.price_ngn))
                          }, cap ${t.quantity_total})`
                      )
                      .join(" · ")}
                  </div>
                </div>
              )}

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Review Note (shown to organizer if rejected)</label>
                <input
                  className="input"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional feedback, e.g. Clarify venue address or ticket pricing..."
                />
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "space-between", flexWrap: "wrap", paddingTop: 6 }}>
                <button
                  type="button"
                  disabled={busy}
                  className="btn btn-outline"
                  onClick={() => onEditBeforePublish(event.slug, Boolean(pending))}
                >
                  Edit Details First
                </button>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    disabled={busy}
                    className="btn btn-outline"
                    style={{ borderColor: "#ef4444", color: "#b91c1c" }}
                    onClick={() => handleDecision("reject")}
                  >
                    {busy ? "Working..." : pending ? "Reject Changes" : "Reject Event"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="btn btn-primary"
                    onClick={() => handleDecision("approve")}
                  >
                    {busy ? "Publishing..." : "Approve & Publish"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
