"use client";

import React from "react";
import Link from "next/link";
import {
  formatEventMonthDay,
  formatEventTime,
  formatNaira,
} from "@/lib/format";

export interface EventCardItem {
  id: number;
  slug: string;
  title: string;
  tagline?: string;
  vibe: string;
  city: string;
  venue: string;
  event_date: string;
  cover_image: string;
  min_price_ngn: number;
  remaining_tickets?: number;
  saved?: boolean;
}

export function EventCard({
  event,
  onToggleSave,
  revealDelay,
  ctaLabel = "Get Tickets",
}: {
  event: EventCardItem;
  onToggleSave?: (slug: string, e: React.MouseEvent) => void;
  revealDelay?: 1 | 2 | 3;
  ctaLabel?: string;
}) {
  const { month, day } = formatEventMonthDay(event.event_date);
  const priceText = event.min_price_ngn > 0 ? formatNaira(event.min_price_ngn) : "FREE";

  return (
    <article
      className="event-card"
      data-reveal=""
      data-reveal-delay={revealDelay ? String(revealDelay) : undefined}
    >
      <Link href={`/events/${event.slug}`} className="event-thumb">
        <div
          className="event-thumb-bg"
          style={{ backgroundImage: `url('${event.cover_image}')` }}
          aria-hidden="true"
        />
        <img src={event.cover_image} alt={event.title} className="event-thumb-poster" />
        <div className="event-thumb-top">
          <span className="event-price-pill">{priceText}</span>
          {onToggleSave ? (
            <button
              type="button"
              onClick={(e) => onToggleSave(event.slug, e)}
              className={`save-heart-btn ${event.saved ? "saved" : ""}`}
              aria-label={event.saved ? "Unsave event" : "Save event"}
            >
              {event.saved ? "Saved" : "Save"}
            </button>
          ) : (
            <span className="badge-vibe">{event.vibe}</span>
          )}
        </div>
      </Link>

      <div className="event-body">
        <div className="event-card-split">
          <div className="event-date-col" aria-label={`${month} ${day}`}>
            <span className="event-date-month">{month}</span>
            <span className="event-date-day">{day}</span>
          </div>

          <div className="event-info-col">
            <Link href={`/events/${event.slug}`}>
              <h3 className="event-title">{event.title}</h3>
            </Link>
            <div className="event-venue">
              {/^coming\s*soon/i.test(event.venue || "")
                ? "Coming Soon"
                : `${event.venue}, ${event.city}`}
            </div>
            <div className="event-meta-line">
              {event.vibe} · {formatEventTime(event.event_date)}
            </div>
          </div>
        </div>

        <div className="event-footer">
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color:
                event.remaining_tickets !== undefined && event.remaining_tickets <= 25
                  ? "var(--nse-warning)"
                  : "var(--nse-slate-light)",
            }}
          >
            {event.remaining_tickets !== undefined
              ? event.remaining_tickets > 0
                ? `${event.remaining_tickets} passes left`
                : "Sold out"
              : event.city}
          </span>
          <Link href={`/events/${event.slug}`} className="btn btn-primary btn-sm">
            {ctaLabel}
          </Link>
        </div>
      </div>
    </article>
  );
}
