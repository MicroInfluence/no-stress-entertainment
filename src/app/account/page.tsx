"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthContext";
import { TicketItemData, TicketStubCard } from "@/components/TicketStubCard";
import { PasswordInput } from "@/components/PasswordInput";
import {
  formatDateTimeShort,
  formatEventDate,
  formatNaira,
} from "@/lib/format";

interface OrderRecord {
  id: number;
  reference: string;
  event_title: string;
  event_slug: string;
  tier_name: string;
  quantity: number;
  service_fee_ngn: number;
  total_ngn: number;
  payment_status: string;
  payment_channel: string;
  created_at: string;
}

interface MerchOrderRecord {
  id: number;
  reference: string;
  merch_title: string;
  event_title: string;
  event_slug: string;
  selected_variant: string;
  selected_size: string;
  quantity: number;
  total_ngn: number;
  delivery_method: string;
  payment_status: string;
  pickup_code: string;
  fulfilled: number;
  created_at: string;
}

interface SavedEventItem {
  id: number;
  slug: string;
  title: string;
  vibe: string;
  city: string;
  venue: string;
  event_date: string;
  cover_image: string;
  min_price_ngn: number;
}

export default function AccountPage() {
  const { user, loading: authLoading, openAuthModal, refreshUser, pushToast } =
    useAuth();

  const [tab, setTab] = useState<"tickets" | "orders" | "saved" | "profile">("tickets");
  const [tickets, setTickets] = useState<TicketItemData[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [merchOrders, setMerchOrders] = useState<MerchOrderRecord[]>([]);
  const [savedEvents, setSavedEvents] = useState<SavedEventItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Guest ticket lookup state (when logged out)
  const [lookupEmail, setLookupEmail] = useState("");
  const [lookupRef, setLookupRef] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [guestTickets, setGuestTickets] = useState<TicketItemData[]>([]);

  // Profile form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [orgName, setOrgName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [claimRef, setClaimRef] = useState("");
  const [claimingOrder, setClaimingOrder] = useState(false);

  const attendeeUser = user?.role === "user" ? user : null;

  const loadSummary = useCallback(async () => {
    if (!attendeeUser) return;
    setLoading(true);
    try {
      const res = await fetch("/api/account/summary", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setTickets(data.tickets || []);
        setOrders(data.orders || []);
        setMerchOrders(data.merchOrders || []);
        setSavedEvents(data.savedEvents || []);
      }
    } finally {
      setLoading(false);
    }
  }, [attendeeUser]);

  useEffect(() => {
    if (attendeeUser) {
      setName(attendeeUser.name);
      setPhone(attendeeUser.phone || "");
      setOrgName(attendeeUser.organization_name || "");
      loadSummary();
    }
  }, [attendeeUser, loadSummary]);

  async function handleGuestLookup(e: React.FormEvent) {
    e.preventDefault();
    setLookupBusy(true);
    setLookupError("");
    setGuestTickets([]);
    try {
      const res = await fetch("/api/tickets/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: lookupEmail, reference: lookupRef }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || "Could not find matching tickets.");
        return;
      }
      setGuestTickets(data.tickets || []);
      pushToast(`Found ${data.tickets?.length || 0} ticket(s).`);
    } catch {
      setLookupError("Network error looking up order.");
    } finally {
      setLookupBusy(false);
    }
  }

  async function handleUnsave(slug: string) {
    const res = await fetch(`/api/events/${slug}/save`, { method: "POST" });
    if (res.ok) {
      setSavedEvents((prev) => prev.filter((e) => e.slug !== slug));
      pushToast("Removed from saved events.");
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, organization_name: orgName }),
      });
      if (res.ok) {
        await refreshUser();
        pushToast("Profile updated.");
      }
    } finally {
      setSavingProfile(false);
    }
  }

  if (authLoading) {
    return (
      <main className="container" style={{ padding: "64px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 48 }}>
          Loading your pass wallet...
        </div>
      </main>
    );
  }

  if (!attendeeUser) {
    return (
      <main>
        <section className="portal-header">
          <div className="container">
            <div className="eyebrow">My Tickets &amp; QR Pass Wallet</div>
            <h1 style={{ fontSize: "clamp(28px, 4vw, 40px)", color: "#fff" }}>
              Your Tickets, Receipts &amp; Saved Nights
            </h1>
            <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, maxWidth: 600 }}>
              Sign in or create an account to view all scannable QR tickets, order receipts, and saved events, or pull a guest order instantly below.
            </p>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="split-grid">
              <div className="panel" style={{ padding: 34, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
                <div>
                  <span className="badge badge-blue" style={{ marginBottom: 12 }}>
                    Member Wallet
                  </span>
                  <h2 style={{ fontSize: 24, marginBottom: 8 }}>Sign In or Create an Account</h2>
                  <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.65 }}>
                    Every ticket purchased with your email syncs automatically into your wallet. Save events, track order receipts, and flash your QR code at the gate.
                  </p>
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => openAuthModal("login")}
                    className="btn btn-primary"
                    style={{ flex: 1 }}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal("register")}
                    className="btn btn-black"
                    style={{ flex: 1 }}
                  >
                    Create Account
                  </button>
                </div>
              </div>

              <div className="panel" style={{ padding: 34 }}>
                <span className="badge badge-black" style={{ marginBottom: 12 }}>
                  Guest Order Lookup
                </span>
                <h2 style={{ fontSize: 22, marginBottom: 6 }}>Checked Out Without an Account?</h2>
                <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 18 }}>
                  Enter the email and order reference from your confirmation receipt to retrieve your QR pass.
                </p>

                {lookupError && (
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
                    {lookupError}
                  </div>
                )}

                <form onSubmit={handleGuestLookup}>
                  <div className="form-group">
                    <label className="form-label">Checkout Email</label>
                    <input
                      className="input"
                      type="email"
                      required
                      value={lookupEmail}
                      onChange={(e) => setLookupEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Order Reference</label>
                    <input
                      className="input mono"
                      required
                      style={{ textTransform: "uppercase" }}
                      value={lookupRef}
                      onChange={(e) => setLookupRef(e.target.value)}
                      placeholder="NSE-PS-XXXX-XXXX"
                    />
                  </div>
                  <button type="submit" disabled={lookupBusy} className="btn btn-primary btn-full">
                    {lookupBusy ? "Searching Order..." : "Retrieve Guest QR Ticket"}
                  </button>
                </form>
              </div>
            </div>

            {guestTickets.length > 0 && (
              <div style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 20 }}>
                <h2 style={{ fontSize: 22 }}>Retrieved Guest Ticket{guestTickets.length > 1 ? "s" : ""}</h2>
                {guestTickets.map((t) => (
                  <TicketStubCard key={t.ticket_code} ticket={t} />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main>
      <section className="portal-header">
        <div className="container" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16 }}>
          <div>
            <div className="eyebrow">No Stress Member Wallet</div>
            <h1 style={{ fontSize: "clamp(28px, 4vw, 38px)", color: "#fff" }}>
              Welcome back, {attendeeUser.name}
            </h1>
            <p style={{ fontSize: 14, color: "var(--nse-muted-dark)", marginTop: 6 }}>
              {attendeeUser.email} {attendeeUser.phone ? `· ${attendeeUser.phone}` : ""}
            </p>
          </div>
          <Link href="/discover" className="btn btn-primary btn-sm">
            Discover More Events
          </Link>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 32 }}>
        <div className="container">
          <div className="tabs-strip no-print">
            <button
              type="button"
              className={`tab-btn ${tab === "tickets" ? "active" : ""}`}
              onClick={() => setTab("tickets")}
            >
              My QR Passes ({tickets.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "orders" ? "active" : ""}`}
              onClick={() => setTab("orders")}
            >
              Order Receipts ({orders.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "saved" ? "active" : ""}`}
              onClick={() => setTab("saved")}
            >
              Saved Wishlist ({savedEvents.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "profile" ? "active" : ""}`}
              onClick={() => setTab("profile")}
            >
              Account Settings
            </button>
          </div>

          {loading ? (
            <div className="panel" style={{ textAlign: "center", padding: 48 }}>
              Loading your account data...
            </div>
          ) : (
            <>
              {tab === "tickets" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                  <div className="panel" style={{ padding: "16px 20px" }}>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!claimRef.trim()) return;
                        setClaimingOrder(true);
                        try {
                          const res = await fetch("/api/tickets/lookup", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              email: attendeeUser.email,
                              reference: claimRef.trim(),
                            }),
                          });
                          const out = await res.json();
                          if (!res.ok) {
                            pushToast(out.error || "Could not link order reference.", "error");
                            return;
                          }
                          setClaimRef("");
                          pushToast(
                            out.claimed
                              ? "Guest ticket linked to your account!"
                              : "Ticket verified and loaded."
                          );
                          await loadSummary();
                        } finally {
                          setClaimingOrder(false);
                        }
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ fontSize: 13, color: "var(--nse-slate)" }}>
                        <strong style={{ color: "var(--nse-ink)" }}>Bought earlier as a guest?</strong>{" "}
                        Enter your Order Reference (from your confirmation email) to link it here.
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", width: "100%", maxWidth: 360 }}>
                        <input
                          className="input mono"
                          style={{ flex: "1 1 180px", minWidth: 0 }}
                          value={claimRef}
                          onChange={(e) => setClaimRef(e.target.value)}
                          placeholder="NSE-BT-..."
                        />
                        <button
                          type="submit"
                          disabled={claimingOrder || !claimRef.trim()}
                          className="btn btn-outline btn-sm"
                        >
                          {claimingOrder ? "Linking..." : "Link Order"}
                        </button>
                      </div>
                    </form>
                  </div>

                  {tickets.length === 0 ? (
                    <div className="panel" style={{ textAlign: "center", padding: 48 }}>
                      <h3 style={{ fontSize: 20, marginBottom: 8 }}>No active tickets yet</h3>
                      <p style={{ color: "var(--nse-slate)", marginBottom: 18 }}>
                        Pick an upcoming experience and check out in seconds.
                      </p>
                      <Link href="/discover" className="btn btn-primary">
                        Explore Events
                      </Link>
                    </div>
                  ) : (
                    tickets.map((t) => <TicketStubCard key={t.ticket_code} ticket={t} />)
                  )}
                </div>
              )}

              {tab === "orders" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 16 }}>Ticket Order &amp; Payment History</h2>
                    {orders.length === 0 ? (
                      <p style={{ color: "var(--nse-slate)" }}>No ticket orders placed yet.</p>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Order Ref</th>
                              <th>Event</th>
                              <th>Tier &amp; Qty</th>
                              <th>Channel</th>
                              <th>Total Paid</th>
                              <th>Date</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {orders.map((o) => (
                              <tr key={o.id}>
                                <td className="mono" style={{ fontWeight: 700 }}>
                                  <Link
                                    href={`/checkout/verify?reference=${encodeURIComponent(o.reference)}&mode=bank_transfer`}
                                    style={{ color: "var(--nse-blue)" }}
                                  >
                                    {o.reference}
                                  </Link>
                                </td>
                                <td>
                                  <Link href={`/events/${o.event_slug}`} style={{ fontWeight: 700 }}>
                                    {o.event_title}
                                  </Link>
                                </td>
                                <td>
                                  {o.quantity}× {o.tier_name}
                                </td>
                                <td style={{ textTransform: "uppercase", fontSize: 12 }}>
                                  {o.payment_channel.replace("_", " ")}
                                </td>
                                <td className="mono" style={{ fontWeight: 800 }}>
                                  {formatNaira(Number(o.total_ngn))}
                                </td>
                                <td>{formatDateTimeShort(o.created_at)}</td>
                                <td>
                                  <span
                                    className={`badge ${
                                      o.payment_status === "paid" ? "badge-success" : "badge-warning"
                                    }`}
                                  >
                                    {o.payment_status.toUpperCase()}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {merchOrders.length > 0 && (
                    <div className="panel">
                      <h2 style={{ fontSize: 20, marginBottom: 16 }}>Official Merch Orders</h2>
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Order Ref</th>
                              <th>Merch Item</th>
                              <th>Event</th>
                              <th>Pickup Code</th>
                              <th>Total</th>
                              <th>Status</th>
                              <th>View</th>
                            </tr>
                          </thead>
                          <tbody>
                            {merchOrders.map((mo) => (
                              <tr key={mo.id}>
                                <td className="mono" style={{ fontWeight: 700 }}>{mo.reference}</td>
                                <td>
                                  <strong>{mo.merch_title}</strong>
                                  <br />
                                  <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                    {mo.quantity}× {[mo.selected_variant, mo.selected_size ? `Size ${mo.selected_size}` : ""].filter(Boolean).join(" · ")}
                                  </span>
                                </td>
                                <td>
                                  <Link href={`/merch?event=${encodeURIComponent(mo.event_slug)}`} style={{ fontWeight: 600 }}>
                                    {mo.event_title}
                                  </Link>
                                </td>
                                <td className="mono" style={{ fontWeight: 800, color: "var(--nse-blue)" }}>
                                  {mo.pickup_code || "Pending"}
                                </td>
                                <td className="mono" style={{ fontWeight: 800 }}>
                                  {formatNaira(Number(mo.total_ngn))}
                                </td>
                                <td>
                                  <span
                                    className={`badge ${
                                      mo.payment_status === "paid"
                                        ? "badge-success"
                                        : mo.payment_status === "declined"
                                        ? "badge-danger"
                                        : "badge-warning"
                                    }`}
                                  >
                                    {mo.payment_status.replace(/_/g, " ").toUpperCase()}
                                  </span>
                                </td>
                                <td>
                                  <Link
                                    href={`/checkout/verify?reference=${encodeURIComponent(mo.reference)}&mode=bank_transfer`}
                                    className="btn btn-outline btn-sm"
                                  >
                                    Open
                                  </Link>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tab === "saved" && (
                <div>
                  {savedEvents.length === 0 ? (
                    <div className="panel" style={{ textAlign: "center", padding: 48 }}>
                      <h3 style={{ fontSize: 20, marginBottom: 8 }}>No wishlisted events yet</h3>
                      <p style={{ color: "var(--nse-slate)", marginBottom: 16 }}>
                        Tap Save on any event card to save it for later.
                      </p>
                      <Link href="/discover" className="btn btn-outline">
                        Browse Events
                      </Link>
                    </div>
                  ) : (
                    <div className="events-grid">
                      {savedEvents.map((ev) => (
                        <article key={ev.id} className="event-card">
                          <Link href={`/events/${ev.slug}`} className="event-thumb">
                            <img src={ev.cover_image} alt={ev.title} />
                            <div className="event-thumb-top">
                              <span className="badge-vibe">{ev.vibe}</span>
                            </div>
                          </Link>
                          <div className="event-body">
                            <div className="event-date-row">
                              <span className="mono">{formatEventDate(ev.event_date)}</span>
                              <span>{ev.city}</span>
                            </div>
                            <h3 className="event-title">{ev.title}</h3>
                            <div className="event-venue">{ev.venue}</div>
                            <div className="event-footer">
                              <div className="price-value">{formatNaira(Number(ev.min_price_ngn || 0))}</div>
                              <div style={{ display: "flex", gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => handleUnsave(ev.slug)}
                                >
                                  Remove
                                </button>
                                <Link href={`/events/${ev.slug}`} className="btn btn-primary btn-sm">
                                  Book
                                </Link>
                              </div>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === "profile" && (
                <div className="split-grid">
                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 16 }}>Update Profile Details</h2>
                    <form onSubmit={handleSaveProfile}>
                      <div className="form-group">
                        <label className="form-label">Full Name</label>
                        <input
                          className="input"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Email Address</label>
                        <input className="input" disabled value={attendeeUser.email} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">WhatsApp / Phone Number</label>
                        <input
                          className="input"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0814 000 0000"
                        />
                      </div>
                      <button type="submit" disabled={savingProfile} className="btn btn-primary">
                        {savingProfile ? "Saving..." : "Save Changes"}
                      </button>
                    </form>
                  </div>

                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 16 }}>Change Password</h2>
                    {passwordError && (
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
                        {passwordError}
                      </div>
                    )}
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setPasswordError("");
                        if (newPassword.length < 8) {
                          setPasswordError("New password must be at least 8 characters.");
                          return;
                        }
                        if (newPassword !== confirmPassword) {
                          setPasswordError("New password and confirmation do not match.");
                          return;
                        }
                        setSavingPassword(true);
                        try {
                          const res = await fetch("/api/auth/password", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ currentPassword, newPassword }),
                          });
                          const out = await res.json();
                          if (!res.ok) {
                            setPasswordError(out.error || "Could not update password.");
                            return;
                          }
                          setCurrentPassword("");
                          setNewPassword("");
                          setConfirmPassword("");
                          pushToast(out.message || "Password updated.");
                        } catch {
                          setPasswordError("Network error while updating password.");
                        } finally {
                          setSavingPassword(false);
                        }
                      }}
                    >
                      <div className="form-group">
                        <label className="form-label">Current Password</label>
                        <PasswordInput
                          required
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Enter current password"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">New Password (min 8 characters)</label>
                        <PasswordInput
                          required
                          minLength={8}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Enter new strong password"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Confirm New Password</label>
                        <PasswordInput
                          required
                          minLength={8}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repeat new password"
                        />
                      </div>
                      <button type="submit" disabled={savingPassword} className="btn btn-black">
                        {savingPassword ? "Updating..." : "Update Password"}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
