"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Copy, MapPin, Printer } from "lucide-react";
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

export function TicketStubCard({ ticket }: { ticket: TicketItemData }) {
  const { pushToast } = useAuth();

  function copyCode() {
    navigator.clipboard?.writeText(ticket.ticket_code);
    pushToast(`Copied ticket code ${ticket.ticket_code}`);
  }

  const isCheckedIn = Number(ticket.checked_in) === 1;

  return (
    <div className="ticket-stub-shell">
      <div className="ticket-stub">
        <div className="ticket-stub-left">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="badge badge-black">{ticket.tier_name || "Event Pass"}</span>
            {isCheckedIn ? (
              <span className="badge badge-blue">
                <Clock size={12} /> Checked In at Gate
              </span>
            ) : (
              <span className="badge badge-success">
                <CheckCircle2 size={12} /> Valid Gate Pass
              </span>
            )}
          </div>

          <div>
            <h3 style={{ fontSize: 24, marginBottom: 4 }}>
              {ticket.event_slug ? (
                <Link href={`/events/${ticket.event_slug}`} style={{ textDecoration: "none" }}>
                  {ticket.event_title || "No Stress Live Experience"}
                </Link>
              ) : (
                ticket.event_title || "No Stress Live Experience"
              )}
            </h3>
            {(ticket.venue || ticket.city) && (
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--nse-slate)" }}>
                <MapPin size={14} />
                <span>
                  {ticket.venue}
                  {ticket.city ? `, ${ticket.city}` : ""}
                </span>
              </div>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: 12,
              paddingTop: 14,
              borderTop: "1px solid var(--nse-border-light)",
              fontSize: 13,
            }}
          >
            <div>
              <div className="price-label">Attendee</div>
              <div style={{ fontWeight: 700, marginTop: 2 }}>{ticket.holder_name}</div>
            </div>
            <div>
              <div className="price-label">Date &amp; Doors</div>
              <div style={{ fontWeight: 700, marginTop: 2 }}>
                {ticket.event_date ? formatEventDate(ticket.event_date) : "Upcoming"}
                {ticket.doors_open ? ` · ${ticket.doors_open}` : ""}
              </div>
            </div>
            <div>
              <div className="price-label">Tier Value</div>
              <div className="mono" style={{ fontWeight: 800, color: "var(--nse-blue)", marginTop: 2 }}>
                {ticket.price_ngn !== undefined ? formatNaira(Number(ticket.price_ngn)) : "Paid"}
              </div>
            </div>
          </div>

          <div className="no-print" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={copyCode}>
              <Copy size={13} /> Copy Code
            </button>
            <button type="button" className="btn btn-black btn-sm" onClick={() => window.print()}>
              <Printer size={13} /> Print / Save PDF
            </button>
          </div>
        </div>

        <div className="ticket-stub-right">
          {ticket.qr_data_url ? (
            <div className="qr-frame">
              <img
                src={ticket.qr_data_url}
                alt={`QR Ticket ${ticket.ticket_code}`}
                width={138}
                height={138}
                style={{ display: "block" }}
              />
            </div>
          ) : (
            <div className="qr-frame" style={{ padding: 24, fontWeight: 700 }}>
              QR READY
            </div>
          )}
          <div className="mono" style={{ fontSize: 14, fontWeight: 800, letterSpacing: "0.08em" }}>
            {ticket.ticket_code}
          </div>
          <div style={{ fontSize: 11, color: "var(--nse-slate)" }}>
            Scan at Express Entry Gate
          </div>
        </div>
      </div>
    </div>
  );
}
