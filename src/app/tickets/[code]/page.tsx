"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { TicketItemData, TicketStubCard } from "@/components/TicketStubCard";
import { useAuth } from "@/components/AuthContext";
import { formatDateTimeShort } from "@/lib/format";

interface TicketLookupResponse {
  valid: boolean;
  canCheckIn: boolean;
  verificationUrl: string;
  ticket: TicketItemData;
}

export default function TicketPassPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(String(params?.code || "")).toUpperCase();
  const { pushToast } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState<TicketLookupResponse | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  const loadTicket = useCallback(async () => {
    if (!code) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(code)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Ticket not found.");
        setData(null);
        return;
      }
      setData(json);
    } catch {
      setError("Network error verifying ticket.");
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  async function handleCheckInNow() {
    if (!data?.ticket?.ticket_code) return;
    setCheckingIn(true);
    try {
      const res = await fetch("/api/tickets/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket_code: data.ticket.ticket_code }),
      });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Check-in failed.", "error");
        return;
      }
      pushToast(out.message || "Guest checked in!");
      await loadTicket();
    } catch {
      pushToast("Network error during gate check-in.", "error");
    } finally {
      setCheckingIn(false);
    }
  }

  if (loading) {
    return (
      <main className="container" style={{ padding: "64px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 48 }}>
          <h1 style={{ fontSize: 24, marginBottom: 8 }}>Verifying Gate Pass...</h1>
          <p className="mono" style={{ color: "var(--nse-slate)" }}>
            {code}
          </p>
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="container" style={{ padding: "64px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 48 }}>
          <span className="badge badge-danger" style={{ marginBottom: 12 }}>
            INVALID PASS
          </span>
          <h1 style={{ fontSize: 28, marginBottom: 10 }}>Ticket Not Found</h1>
          <p style={{ color: "var(--nse-slate)", marginBottom: 20 }}>{error}</p>
          <Link href="/discover" className="btn btn-primary">
            Explore Upcoming Events
          </Link>
        </div>
      </main>
    );
  }

  const isCheckedIn = Number(data.ticket.checked_in) === 1;

  return (
    <main>
      <section className="portal-header">
        <div className="container">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16 }}>
            <div>
              <span
                className={`badge ${
                  !data.valid
                    ? "badge-danger"
                    : isCheckedIn
                    ? "badge-blue"
                    : "badge-success"
                }`}
              >
                {!data.valid
                  ? "UNPAID / INVALID"
                  : isCheckedIn
                  ? "ALREADY CHECKED IN"
                  : "VALID NO STRESS GATE PASS"}
              </span>
              <h1 style={{ fontSize: "clamp(26px, 4vw, 40px)", color: "#fff", marginTop: 12 }}>
                {data.ticket.event_title}
              </h1>
              <p style={{ color: "var(--nse-muted-dark)", marginTop: 6, fontSize: 14 }}>
                Pass Code:{" "}
                <strong className="mono" style={{ color: "#6ba4ff" }}>
                  {data.ticket.ticket_code}
                </strong>{" "}
                · Holder: <strong style={{ color: "#fff" }}>{data.ticket.holder_name}</strong>
                {isCheckedIn && data.ticket.checked_in_at
                  ? ` · Checked in ${formatDateTimeShort(data.ticket.checked_in_at)}`
                  : ""}
              </p>
            </div>

            {data.canCheckIn && data.valid && (
              <button
                type="button"
                disabled={checkingIn || isCheckedIn}
                onClick={handleCheckInNow}
                className={`btn btn-lg ${isCheckedIn ? "btn-outline-dark" : "btn-primary"}`}
              >
                {checkingIn
                  ? "Checking In..."
                  : isCheckedIn
                  ? "Guest Already Checked In"
                  : "Confirm Gate Check-In"}
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <TicketStubCard ticket={data.ticket} />
          <div className="no-print" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/account" className="btn btn-outline">
              My Ticket Wallet
            </Link>
            {data.ticket.event_slug && (
              <Link href={`/events/${data.ticket.event_slug}`} className="btn btn-primary">
                View Event Page
              </Link>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
