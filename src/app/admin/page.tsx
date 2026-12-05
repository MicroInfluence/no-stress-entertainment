"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/components/AuthContext";
import { getPortalDisplayDomain } from "@/lib/subdomains";
import {
  EVENT_VIBES,
  formatDateTimeShort,
  formatNaira,
} from "@/lib/format";

interface AdminOverviewData {
  paystackLiveMode: boolean;
  kpis: {
    platformGmvNgn: number;
    platformFeesNgn: number;
    totalUsers: number;
    totalTicketsIssued: number;
    activeSubscribers: number;
    unreadMessages: number;
  };
  events: Array<{
    id: number;
    slug: string;
    title: string;
    organizer_name: string;
    organization_name: string;
    city: string;
    vibe: string;
    status: string;
    featured: number;
    total_sold: number;
    total_capacity: number;
    gross_revenue_ngn: number;
  }>;
  organizers: Array<{
    id: number;
    name: string;
    email: string;
    organization_name: string;
    verified: number;
    paystack_subaccount_code: string;
    event_count: number;
  }>;
  orders: Array<{
    id: number;
    reference: string;
    buyer_name: string;
    buyer_email: string;
    event_title: string;
    tier_name: string;
    quantity: number;
    total_ngn: number;
    payment_status: string;
    payment_channel: string;
    created_at: string;
  }>;
  webhooks: Array<{
    id: number;
    event_type: string;
    reference: string;
    verified: number;
    processed: number;
    received_at: string;
  }>;
  subscribers: Array<{
    id: number;
    email: string;
    name: string;
    favorite_vibe: string;
    status: string;
    created_at: string;
  }>;
  campaigns: Array<{
    id: number;
    subject: string;
    target_vibe: string;
    recipient_count: number;
    sent_at: string;
  }>;
  messages: Array<{
    id: number;
    name: string;
    email: string;
    phone: string;
    channel: string;
    subject: string;
    message: string;
    status: string;
    admin_note: string;
    created_at: string;
  }>;
}

export default function AdminPage() {
  const { host, user, loading: authLoading, demoLogin, refreshUser, pushToast } = useAuth();

  // Dedicated Admin Login State
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminError, setAdminError] = useState("");

  const [tab, setTab] = useState<"moderation" | "paystack" | "newsletter" | "inbox">("moderation");
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);

  // Newsletter Broadcast Composer
  const [subject, setSubject] = useState("Weekend Vibe Drop: Blue Wave VIP Passes Selling Fast!");
  const [previewText, setPreviewText] = useState("Lock in your express QR pass in seconds.");
  const [targetVibe, setTargetVibe] = useState("All Vibes");
  const [bodyHtml, setBodyHtml] = useState(
    "Lagos, your weekend lineup is officially live on No Stress Entertainment. Tap through to book your pass with instant confirmation and zero gate queues."
  );
  const [sendingCampaign, setSendingCampaign] = useState(false);
  const [pingingWebhook, setPingingWebhook] = useState(false);

  const isAdmin = user?.role === "admin";

  const loadAdmin = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  async function updateEventModeration(
    slug: string,
    patch: { status?: string; featured?: boolean }
  ) {
    const res = await fetch(`/api/events/${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      pushToast("Event moderation updated!");
      loadAdmin();
    }
  }

  async function toggleOrganizerVerified(organizerId: number, verified: boolean) {
    const res = await fetch("/api/admin/overview", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizer_id: organizerId, verified }),
    });
    if (res.ok) {
      pushToast(verified ? "Organizer verified!" : "Organizer verification paused.");
      loadAdmin();
    }
  }

  async function handleTestWebhookPing() {
    setPingingWebhook(true);
    try {
      const res = await fetch("/api/paystack/test-webhook", { method: "POST" });
      const out = await res.json();
      if (res.ok && out.ok) {
        pushToast(`HMAC-SHA512 Webhook Verified! Sig: ${out.signaturePreview}`);
        loadAdmin();
      } else {
        pushToast("Webhook diagnostic failed.", "error");
      }
    } finally {
      setPingingWebhook(false);
    }
  }

  async function handleSendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    setSendingCampaign(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          preview_text: previewText,
          target_vibe: targetVibe,
          body_html: `<p>${bodyHtml}</p>`,
        }),
      });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Broadcast failed.", "error");
        return;
      }
      pushToast(out.message);
      loadAdmin();
    } finally {
      setSendingCampaign(false);
    }
  }

  async function handleResolveInquiry(id: number, nextStatus: "resolved" | "unread") {
    const res = await fetch("/api/contact", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        status: nextStatus,
        admin_note: nextStatus === "resolved" ? "Handled by No Stress HQ" : "",
      }),
    });
    if (res.ok) {
      pushToast(`Inquiry marked ${nextStatus}.`);
      loadAdmin();
    }
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setAdminBusy(true);
    setAdminError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      });
      const out = await res.json();
      if (!res.ok) {
        setAdminError(out.error || "Admin authentication failed.");
        return;
      }
      await refreshUser();
      pushToast(`Signed in to Admin Command Center as ${out.user.name}`);
    } catch {
      setAdminError("Network error. Please try again.");
    } finally {
      setAdminBusy(false);
    }
  }

  if (authLoading) {
    return (
      <main className="container" style={{ padding: "64px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 48 }}>
          Loading Admin Command Center...
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    const adminDomain = getPortalDisplayDomain("admin", host);
    return (
      <main>
        <section className="portal-header">
          <div className="container">
            <div className="eyebrow">Dedicated Subdomain · {adminDomain}</div>
            <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", color: "#fff" }}>
              No Stress Admin Command Center
            </h1>
            <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, maxWidth: 600 }}>
              Restricted governance console for event moderation, organizer verification, payment webhook audits, newsletter broadcasts, and concierge inbox management.
            </p>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="panel" style={{ maxWidth: 480, margin: "0 auto", padding: 34 }}>
              <h2 style={{ fontSize: 22, marginBottom: 6 }}>Administrator Sign In</h2>
              <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 18 }}>
                Authorized No Stress Entertainment HQ personnel only.
              </p>

              {adminError && (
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
                  {adminError}
                </div>
              )}

              <form onSubmit={handleAdminLogin}>
                <div className="form-group">
                  <label className="form-label">HQ Admin Email</label>
                  <input
                    className="input"
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@nostress.ng"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Password</label>
                  <input
                    className="input"
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                <button type="submit" disabled={adminBusy} className="btn btn-primary btn-full btn-lg">
                  {adminBusy ? "Verifying Credentials..." : "Sign In to Admin Console"}
                </button>
              </form>

              <div
                style={{
                  marginTop: 20,
                  paddingTop: 16,
                  borderTop: "1px solid var(--nse-border-light)",
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    color: "var(--nse-slate)",
                    marginBottom: 10,
                  }}
                >
                  Local Demo Admin Account (admin@nostress.ng)
                </div>
                <button
                  type="button"
                  onClick={() => demoLogin("admin@nostress.ng")}
                  className="btn btn-outline btn-sm btn-full"
                  id="admin-gate-demo-btn"
                >
                  Sign In as Demo Admin (Chidi Nwosu)
                </button>
              </div>
            </div>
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
            <div className="eyebrow">No Stress Entertainment HQ · Governance</div>
            <h1 style={{ fontSize: "clamp(28px, 3.8vw, 38px)", color: "#fff" }}>
              Admin Command Center
            </h1>
            <p style={{ fontSize: 13, color: "var(--nse-muted-dark)", marginTop: 6 }}>
              Signed in as {user.name} ({user.email})
            </p>
          </div>

          <span className="badge badge-blue" style={{ padding: "8px 14px", fontSize: 12 }}>
            Gateway Mode: {data?.paystackLiveMode ? "Live API Keys Active" : "Sandbox Mode"}
          </span>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 30 }}>
        <div className="container">
          {data && (
            <div className="kpi-grid">
              <div className="kpi-card dark">
                <div className="kpi-label">Platform GMV (NGN)</div>
                <div className="kpi-value">{formatNaira(data.kpis.platformGmvNgn)}</div>
                <div style={{ fontSize: 12, color: "#6ba4ff", marginTop: 4 }}>
                  {data.kpis.totalTicketsIssued} QR Passes Minted
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Platform Service Fees</div>
                <div className="kpi-value" style={{ color: "var(--nse-blue)" }}>
                  {formatNaira(data.kpis.platformFeesNgn)}
                </div>
                <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 4 }}>
                  5% Capped Fee Model
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Newsletter Insiders</div>
                <div className="kpi-value">{data.kpis.activeSubscribers}</div>
                <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 4 }}>
                  {data.campaigns.length} Campaign(s) Sent
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Concierge Inbox</div>
                <div className="kpi-value">
                  {data.kpis.unreadMessages} Unread
                </div>
                <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 4 }}>
                  {data.messages.length} Total Inquiries
                </div>
              </div>
            </div>
          )}

          <div className="tabs-strip">
            <button
              type="button"
              className={`tab-btn ${tab === "moderation" ? "active" : ""}`}
              onClick={() => setTab("moderation")}
            >
              Events &amp; Organizers
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "paystack" ? "active" : ""}`}
              onClick={() => setTab("paystack")}
            >
              Orders &amp; Webhooks
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "newsletter" ? "active" : ""}`}
              onClick={() => setTab("newsletter")}
            >
              Newsletter Studio
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "inbox" ? "active" : ""}`}
              onClick={() => setTab("inbox")}
            >
              Contact Inbox ({data?.kpis.unreadMessages || 0})
            </button>
          </div>

          {loading && !data ? (
            <div className="panel" style={{ textAlign: "center", padding: 48 }}>
              Loading platform governance data...
            </div>
          ) : (
            <>
              {/* TAB 1: EVENTS & ORGANIZERS MODERATION */}
              {tab === "moderation" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 14 }}>All Platform Events</h2>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Event</th>
                            <th>Organizer</th>
                            <th>Sales</th>
                            <th>Revenue</th>
                            <th>Status</th>
                            <th>Hero Spotlight</th>
                            <th>Moderation</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data?.events.map((ev) => (
                            <tr key={ev.id}>
                              <td>
                                <strong>{ev.title}</strong>
                                <br />
                                <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                  {ev.vibe} · {ev.city}
                                </span>
                              </td>
                              <td>{ev.organization_name || ev.organizer_name}</td>
                              <td className="mono">
                                {ev.total_sold} / {ev.total_capacity}
                              </td>
                              <td className="mono" style={{ fontWeight: 700 }}>
                                {formatNaira(Number(ev.gross_revenue_ngn))}
                              </td>
                              <td>
                                <span
                                  className={`badge ${
                                    ev.status === "published"
                                      ? "badge-success"
                                      : ev.status === "pending"
                                      ? "badge-warning"
                                      : "badge-danger"
                                  }`}
                                >
                                  {ev.status.toUpperCase()}
                                </span>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateEventModeration(ev.slug, {
                                      featured: ev.featured !== 1,
                                    })
                                  }
                                  className={`btn btn-sm ${
                                    ev.featured === 1 ? "btn-primary" : "btn-outline"
                                  }`}
                                >
                                  {ev.featured === 1 ? "Featured" : "Feature"}
                                </button>
                              </td>
                              <td>
                                {ev.status !== "published" ? (
                                  <button
                                    type="button"
                                    className="btn btn-black btn-sm"
                                    onClick={() =>
                                      updateEventModeration(ev.slug, { status: "published" })
                                    }
                                  >
                                    Approve
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={() =>
                                      updateEventModeration(ev.slug, { status: "suspended" })
                                    }
                                  >
                                    Pause
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 14 }}>Registered Organizers</h2>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Brand / Promoter</th>
                            <th>Contact</th>
                            <th>Settlement Subaccount</th>
                            <th>Events</th>
                            <th>Verification</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data?.organizers.map((org) => (
                            <tr key={org.id}>
                              <td>
                                <strong>{org.organization_name || org.name}</strong>
                              </td>
                              <td>
                                {org.name} · {org.email}
                              </td>
                              <td className="mono">{org.paystack_subaccount_code || "—"}</td>
                              <td className="mono">{org.event_count}</td>
                              <td>
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleOrganizerVerified(org.id, org.verified !== 1)
                                  }
                                  className={`btn btn-sm ${
                                    org.verified === 1 ? "btn-primary" : "btn-outline"
                                  }`}
                                >
                                  {org.verified === 1 ? "Verified" : "Verify Now"}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PAYSTACK ORDERS & WEBHOOKS */}
              {tab === "paystack" && (
                <div className="split-grid">
                  <div className="panel">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                      <h2 style={{ fontSize: 20 }}>HMAC-SHA512 Webhook Audit Log</h2>
                      <button
                        type="button"
                        disabled={pingingWebhook}
                        onClick={handleTestWebhookPing}
                        className="btn btn-primary btn-sm"
                      >
                        {pingingWebhook ? "Pinging..." : "Test Signed Webhook"}
                      </button>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {data?.webhooks.map((wh) => (
                        <div
                          key={wh.id}
                          style={{
                            padding: "12px 14px",
                            borderRadius: 12,
                            background: "var(--nse-alabaster)",
                            border: "1px solid var(--nse-border-light)",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 10,
                            fontSize: 12,
                          }}
                        >
                          <div>
                            <span className="mono" style={{ fontWeight: 800, color: "var(--nse-blue)" }}>
                              {wh.event_type}
                            </span>{" "}
                            · <span className="mono">{wh.reference}</span>
                            <div style={{ color: "var(--nse-slate-light)", marginTop: 2 }}>
                              {formatDateTimeShort(wh.received_at)}
                            </div>
                          </div>
                          <span className="badge badge-success">HMAC Verified</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 14 }}>Recent Transactions</h2>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Reference</th>
                            <th>Buyer &amp; Event</th>
                            <th>Amount</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data?.orders.map((o) => (
                            <tr key={o.id}>
                              <td className="mono" style={{ fontWeight: 700 }}>
                                {o.reference}
                              </td>
                              <td>
                                <strong>{o.buyer_name}</strong>
                                <br />
                                <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                  {o.quantity}× {o.tier_name} ({o.event_title})
                                </span>
                              </td>
                              <td className="mono" style={{ fontWeight: 800 }}>
                                {formatNaira(Number(o.total_ngn))}
                              </td>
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
                  </div>
                </div>
              )}

              {/* TAB 3: NEWSLETTER STUDIO */}
              {tab === "newsletter" && (
                <div className="split-grid">
                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 6 }}>Newsletter Broadcast Composer</h2>
                    <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 16 }}>
                      Send targeted event drops to No Stress Insider subscribers segmented by vibe.
                    </p>
                    <form onSubmit={handleSendBroadcast}>
                      <div className="form-group">
                        <label className="form-label">Campaign Subject Line</label>
                        <input
                          className="input"
                          required
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                        />
                      </div>
                      <div className="form-row-2">
                        <div className="form-group">
                          <label className="form-label">Target Vibe Segment</label>
                          <select
                            className="select"
                            value={targetVibe}
                            onChange={(e) => setTargetVibe(e.target.value)}
                          >
                            <option value="All Vibes">All Vibes</option>
                            {EVENT_VIBES.map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group">
                          <label className="form-label">Inbox Preview Snippet</label>
                          <input
                            className="input"
                            value={previewText}
                            onChange={(e) => setPreviewText(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Message Body</label>
                        <textarea
                          className="textarea"
                          rows={4}
                          required
                          value={bodyHtml}
                          onChange={(e) => setBodyHtml(e.target.value)}
                        />
                      </div>
                      <button type="submit" disabled={sendingCampaign} className="btn btn-primary">
                        {sendingCampaign ? "Dispatching..." : "Dispatch Newsletter Campaign"}
                      </button>
                    </form>

                    <div style={{ marginTop: 24 }}>
                      <h3 style={{ fontSize: 15, marginBottom: 10 }}>Sent Broadcast History</h3>
                      {data?.campaigns.map((c) => (
                        <div
                          key={c.id}
                          style={{
                            padding: "10px 12px",
                            borderRadius: 10,
                            background: "var(--nse-alabaster)",
                            marginBottom: 8,
                            fontSize: 13,
                          }}
                        >
                          <strong>{c.subject}</strong>
                          <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 2 }}>
                            Segment: {c.target_vibe} · Delivered to {c.recipient_count} subscriber(s) ·{" "}
                            {formatDateTimeShort(c.sent_at)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 14 }}>
                      Active Subscribers ({data?.subscribers.length || 0})
                    </h2>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Subscriber</th>
                            <th>Preferred Vibe</th>
                            <th>Joined</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data?.subscribers.map((s) => (
                            <tr key={s.id}>
                              <td>
                                <strong>{s.name || "Insider Member"}</strong>
                                <br />
                                <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                  {s.email}
                                </span>
                              </td>
                              <td>
                                <span className="badge badge-blue">{s.favorite_vibe}</span>
                              </td>
                              <td>{formatDateTimeShort(s.created_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: CONTACT & CONCIERGE INBOX */}
              {tab === "inbox" && (
                <div className="panel">
                  <h2 style={{ fontSize: 20, marginBottom: 16 }}>
                    Customer &amp; Concierge Inquiries ({data?.messages.length || 0})
                  </h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    {data?.messages.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          padding: 18,
                          borderRadius: 14,
                          border: "1px solid var(--nse-border-light)",
                          background: m.status === "unread" ? "var(--nse-ice)" : "#fff",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                          <div>
                            <strong style={{ fontSize: 15 }}>{m.subject}</strong>
                            <div style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                              From <strong>{m.name}</strong> ({m.email}
                              {m.phone ? ` · ${m.phone}` : ""}) via{" "}
                              <span style={{ textTransform: "uppercase", fontWeight: 700 }}>
                                {m.channel.replace("_", " ")}
                              </span>{" "}
                              · {formatDateTimeShort(m.created_at)}
                            </div>
                          </div>
                          <span
                            className={`badge ${
                              m.status === "unread" ? "badge-blue" : "badge-success"
                            }`}
                          >
                            {m.status.toUpperCase()}
                          </span>
                        </div>

                        <p style={{ fontSize: 14, color: "var(--nse-ink)", marginBottom: 12 }}>
                          {m.message}
                        </p>

                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {m.status === "unread" ? (
                            <button
                              type="button"
                              className="btn btn-black btn-sm"
                              onClick={() => handleResolveInquiry(m.id, "resolved")}
                            >
                              Mark Resolved
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleResolveInquiry(m.id, "unread")}
                            >
                              Reopen
                            </button>
                          )}
                          <a href={`mailto:${m.email}?subject=Re: ${encodeURIComponent(m.subject)}`} className="btn btn-outline btn-sm">
                            Reply via Email
                          </a>
                          {m.phone && (
                            <a
                              href={`https://wa.me/${m.phone.replace(/\D/g, "")}`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-primary btn-sm"
                            >
                              Reply on WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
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
