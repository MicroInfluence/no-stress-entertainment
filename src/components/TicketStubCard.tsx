"use client";

import React from "react";
import Link from "next/link";
import { formatEventDate, formatNaira } from "@/lib/format";
import { useAuth } from "./AuthContext";

export interface TicketItemData {
  id?: number;
  ticket_code: string;
  holder_name: string;
  holder_email: string;
  checked_in: number;
  checked_in_at?: string | null;
  qr_data_url?: string;
  event_title?: string;
  event_slug?: string;
  venue?: string;
  city?: string;
  event_date?: string;
  doors_open?: string;
  tier_name?: string;
  price_ngn?: number;
  order_reference?: string;
}

function getTierVariant(tierName?: string): "vip" | "standard" {
  const lower = (tierName || "").toLowerCase();
  if (
    lower.includes("vip") ||
    lower.includes("table") ||
    lower.includes("patron") ||
    lower.includes("backstage") ||
    lower.includes("front") ||
    lower.includes("cabana")
  ) {
    return "vip";
  }
  return "standard";
}

function formatNumericDate(isoDate?: string): string {
  if (!isoDate) return "UPCOMING";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}-${mm}-${yy}`;
}

function buildBarcodeBars(code: string): number[] {
  const bars: number[] = [];
  const seed = code || "NSE-0000-0000";
  for (let i = 0; i < 34; i++) {
    const ch = seed.charCodeAt(i % seed.length);
    const weight = ((ch * (i + 3)) % 4) + 1;
    bars.push(weight);
  }
  return bars;
}

export function TicketStubCard({ ticket }: { ticket: TicketItemData }) {
  const { pushToast } = useAuth();

  function copyCode() {
    navigator.clipboard?.writeText(ticket.ticket_code);
    pushToast(`Copied ticket code ${ticket.ticket_code}`);
  }

  function copyTicketLink() {
    const url = `${window.location.origin}/tickets/${encodeURIComponent(ticket.ticket_code)}`;
    navigator.clipboard?.writeText(url);
    pushToast("Unique ticket link copied!");
  }

  const isCheckedIn = Number(ticket.checked_in) === 1;
  const variant = getTierVariant(ticket.tier_name);
  const shortDate = formatNumericDate(ticket.event_date);
  const readableDate = ticket.event_date ? formatEventDate(ticket.event_date) : "Upcoming";
  const barcodeBars = buildBarcodeBars(ticket.ticket_code);

  return (
    <div className="nse-ticket-wrap" data-reveal="">
      <div className={`nse-ticket nse-ticket--${variant}`}>
        {/* ==================== LEFT MAIN PASS BODY ==================== */}
        <div className="nse-ticket-main">
          <div className="nse-ticket-top">
            {/* Brand Lockup + Event Info */}
            <div className="nse-ticket-brand-col">
              <div className="nse-ticket-monogram-row">
                <img
                  src="/images/nse-logo-light.png"
                  alt="No Stress Entertainment Ltd"
                  className="brand-logo-img-ticket"
                />
              </div>

              <div className="nse-ticket-event-block">
                <h3 className="nse-ticket-title">
                  {ticket.event_slug ? (
                    <Link href={`/events/${ticket.event_slug}`}>
                      {ticket.event_title || "No Stress Live Experience"}
                    </Link>
                  ) : (
                    ticket.event_title || "No Stress Live Experience"
                  )}
                </h3>
                {(ticket.venue || ticket.city) && (
                  <div className="nse-ticket-venue">
                    {ticket.venue}
                    {ticket.city ? `, ${ticket.city}` : ""}
                  </div>
                )}
              </div>
            </div>

            {/* Right Serial Accent Block */}
            <div className="nse-ticket-serial-col">
              <span className={`badge ${isCheckedIn ? "badge-blue" : "badge-success"}`}>
                {isCheckedIn ? "Checked In" : "Valid Gate Pass"}
              </span>

              <div className="nse-ticket-code-group">
                <div className="nse-ticket-accent-bar-row">
                  <span className="nse-ticket-accent-bar" />
                  <span className="nse-ticket-micro-tag">NSE</span>
                </div>
                <div className="nse-ticket-serial mono">{ticket.ticket_code}</div>
              </div>

              <div className="nse-ticket-holder-meta">
                <div>
                  <span className="nse-ticket-meta-k">Holder</span>
                  <span className="nse-ticket-meta-v">{ticket.holder_name}</span>
                </div>
                {ticket.price_ngn !== undefined && (
                  <div>
                    <span className="nse-ticket-meta-k">Value</span>
                    <span className="nse-ticket-meta-v mono">
                      {Number(ticket.price_ngn) === 0 ? "FREE" : formatNaira(Number(ticket.price_ngn))}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Full-Bleed Colored Tier Strip */}
          <div className="nse-ticket-strip">
            <div className="nse-ticket-strip-qr">
              {ticket.qr_data_url ? (
                <img
                  src={ticket.qr_data_url}
                  alt={`QR ${ticket.ticket_code}`}
                  width={36}
                  height={36}
                />
              ) : (
                <span>QR</span>
              )}
            </div>
            <span className="mono nse-ticket-strip-date">{shortDate}</span>
            <span className="nse-ticket-strip-tier">{ticket.tier_name || "General Pass"}</span>
            <span className="mono nse-ticket-strip-time">
              {ticket.doors_open ? `Doors ${ticket.doors_open}` : readableDate}
            </span>
          </div>
        </div>

        {/* ==================== PERFORATED TEAR SEAM ==================== */}
        <div className="nse-ticket-perf" aria-hidden="true" />

        {/* ==================== RIGHT JET-BLACK TEAR-OFF STUB ==================== */}
        <div className="nse-ticket-stub">
          <div className="nse-ticket-stub-top">
            <div className="nse-ticket-stub-qr">
              {ticket.qr_data_url ? (
                <img
                  src={ticket.qr_data_url}
                  alt={`Scannable QR Ticket ${ticket.ticket_code}`}
                  width={94}
                  height={94}
                />
              ) : (
                <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: "#070a12" }}>
                  QR READY
                </span>
              )}
            </div>

            <div className="nse-ticket-stub-id">
              <div className="nse-ticket-accent-bar-row">
                <span className="nse-ticket-accent-bar" />
                <span className="nse-ticket-micro-tag-light">NSE</span>
              </div>
              <div className="mono nse-ticket-stub-serial">{ticket.ticket_code}</div>
            </div>
          </div>

          <div className="nse-ticket-stub-bottom">
            <div className="nse-ticket-barcode" aria-hidden="true">
              {barcodeBars.map((w, idx) => (
                <span
                  key={idx}
                  className="nse-ticket-bar"
                  style={{ height: w === 1 ? 1 : w === 2 ? 2 : w === 3 ? 3 : 4 }}
                />
              ))}
            </div>

            <div className="nse-ticket-vertical-meta mono">
              <span>{shortDate}</span>
              <span>{ticket.tier_name || "General Pass"}</span>
              <span>{ticket.doors_open ? `Doors ${ticket.doors_open}` : readableDate}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Clean Action Bar Below Ticket (hidden when printing) */}
      <div className="nse-ticket-actions no-print">
        <span style={{ fontSize: 12, color: "var(--nse-slate)", fontWeight: 600 }}>
          Express Gate Pass · {readableDate}
          {ticket.order_reference ? ` · Ref ${ticket.order_reference}` : ""}
        </span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={copyTicketLink}>
            Copy Ticket Link
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={copyCode}>
            Copy Code
          </button>
          <button type="button" className="btn btn-black btn-sm" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </div>
      </div>
    </div>
  );
}
