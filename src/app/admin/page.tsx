"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/components/AuthContext";
import { EventEditorModal } from "@/components/EventEditorModal";
import { EventReviewModal } from "@/components/EventReviewModal";
import { PasswordInput } from "@/components/PasswordInput";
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
    pendingReviews?: number;
    pendingTransfers?: number;
    pendingPayouts?: number;
    pendingMerchReviews?: number;
    merchGmvNgn?: number;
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
    pending_changes_json?: string | null;
    review_note?: string;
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
    transfer_bank?: string;
    transfer_sender_name?: string;
    transfer_note?: string;
    transfer_receipt_url?: string;
    created_at: string;
  }>;
  merchItems?: Array<{
    id: number;
    slug: string;
    title: string;
    event_title: string;
    event_slug: string;
    organization_name: string;
    price_ngn: number;
    stock_total: number;
    stock_sold: number;
    variants: Array<{ name: string; image: string }>;
    sizes: string[];
    images: string[];
    status: string;
  }>;
  merchOrders?: Array<{
    id: number;
    reference: string;
    buyer_name: string;
    buyer_email: string;
    buyer_phone?: string;
    merch_title: string;
    event_title: string;
    selected_variant: string;
    selected_size: string;
    quantity: number;
    total_ngn: number;
    delivery_method: string;
    delivery_address?: string;
    payment_status: string;
    payment_channel: string;
    transfer_bank?: string;
    transfer_sender_name?: string;
    transfer_note?: string;
    transfer_receipt_url?: string;
    pickup_code?: string;
    fulfilled?: number;
    created_at: string;
  }>;
  payouts?: Array<{
    id: number;
    organizer_id: number;
    organizer_name: string;
    organization_name: string;
    organizer_email: string;
    organizer_phone: string;
    amount_ngn: number;
    bank_name: string;
    account_number: string;
    reference: string;
    status: string;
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
  const { host, user, loading: authLoading, refreshUser, pushToast } = useAuth();

  // Dedicated Admin Login State
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [adminForgot, setAdminForgot] = useState(false);
  const [adminInfo, setAdminInfo] = useState("");

  const [tab, setTab] = useState<"moderation" | "paystack" | "payouts" | "newsletter" | "inbox">("moderation");
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [updatingPayoutId, setUpdatingPayoutId] = useState<number | null>(null);

  // Newsletter Broadcast Composer
  const [subject, setSubject] = useState("");
  const [previewText, setPreviewText] = useState("");
  const [targetVibe, setTargetVibe] = useState("All Vibes");
  const [bodyHtml, setBodyHtml] = useState("");
  const [sendingCampaign, setSendingCampaign] = useState(false);

  // Admin Event Edit & Change Review Modals
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editUsePendingDraft, setEditUsePendingDraft] = useState(false);
  const [reviewingSlug, setReviewingSlug] = useState<string | null>(null);
  const [verifyingRef, setVerifyingRef] = useState<string | null>(null);
  const [updatingMerchSlug, setUpdatingMerchSlug] = useState<string | null>(null);
  const [receiptModalOrder, setReceiptModalOrder] = useState<{
    reference: string;
    buyer_name: string;
    event_title: string;
    tier_name: string;
    quantity: number;
    total_ngn: number;
    transfer_bank?: string;
    transfer_sender_name?: string;
    transfer_receipt_url?: string;
  } | null>(null);

  // Admin Password / Email Update Modal
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [secEmail, setSecEmail] = useState("");
  const [secCurrentPw, setSecCurrentPw] = useState("");
  const [secNewPw, setSecNewPw] = useState("");
  const [secConfirmPw, setSecConfirmPw] = useState("");
  const [secBusy, setSecBusy] = useState(false);
  const [secError, setSecError] = useState("");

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

  async function handleVerifyTransfer(reference: string, action: "approve" | "decline") {
    setVerifyingRef(reference);
    try {
      const res = await fetch("/api/admin/orders/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, action }),
      });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Could not process transfer decision.", "error");
        return;
      }
      pushToast(out.message || "Order updated.");
      setReceiptModalOrder(null);
      loadAdmin();
    } finally {
      setVerifyingRef(null);
    }
  }

  async function handlePayoutDecision(payoutId: number, action: "approve" | "decline") {
    setUpdatingPayoutId(payoutId);
    try {
      const res = await fetch("/api/admin/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payout_id: payoutId, action }),
      });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Could not update payout.", "error");
        return;
      }
      pushToast(out.message || "Payout updated.");
      loadAdmin();
    } finally {
      setUpdatingPayoutId(null);
    }
  }

  async function handleToggleMerchModeration(
    slug: string,
    nextStatus: "published" | "paused"
  ) {
    setUpdatingMerchSlug(slug);
    try {
      const res = await fetch(`/api/merch/${slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        pushToast(`Merch ${nextStatus === "published" ? "published" : "paused"}!`);
        loadAdmin();
      } else {
        const out = await res.json().catch(() => ({}));
        pushToast(out.error || "Could not update merch status.", "error");
      }
    } finally {
      setUpdatingMerchSlug(null);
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
    setAdminInfo("");
    try {
      if (adminForgot) {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: adminEmail }),
        });
        const out = await res.json();
        if (!res.ok) {
          setAdminError(out.error || "Could not send password reset link.");
          return;
        }
        setAdminInfo(out.message || "Reset link sent if an Admin account matches that email.");
        return;
      }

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

  function openSecurityModal() {
    setSecEmail(user?.email || "");
    setSecCurrentPw("");
    setSecNewPw("");
    setSecConfirmPw("");
    setSecError("");
    setShowSecurityModal(true);
  }

  async function handleSecurityUpdate(e: React.FormEvent) {
    e.preventDefault();
    setSecError("");
    if (secNewPw && secNewPw !== secConfirmPw) {
      setSecError("New password and confirmation do not match.");
      return;
    }
    setSecBusy(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: secCurrentPw,
          newPassword: secNewPw,
          newEmail: secEmail.trim(),
        }),
      });
      const out = await res.json();
      if (!res.ok) {
        setSecError(out.error || "Could not update admin credentials.");
        return;
      }
      setShowSecurityModal(false);
      await refreshUser();
      pushToast(out.message || "Admin credentials updated.");
    } catch {
      setSecError("Network error while updating credentials.");
    } finally {
      setSecBusy(false);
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

              {adminInfo && (
                <div
                  style={{
                    background: "rgba(19, 91, 236, 0.1)",
                    border: "1px solid rgba(19, 91, 236, 0.28)",
                    color: "var(--nse-ink)",
                    padding: "10px 12px",
                    borderRadius: 10,
                    fontSize: 13,
                    fontWeight: 600,
                    marginBottom: 14,
                    lineHeight: 1.5,
                  }}
                >
                  {adminInfo}
                </div>
              )}

              <form onSubmit={handleAdminLogin}>
                {adminForgot && (
                  <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 14, lineHeight: 1.55 }}>
                    Enter your HQ Admin email to receive a one-time password reset link (valid for 20 minutes).
                  </p>
                )}
                <div className="form-group">
                  <label className="form-label">HQ Admin Email</label>
                  <input
                    className="input"
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@nostressentertainment.com"
                  />
                </div>
                {!adminForgot && (
                  <div className="form-group">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label className="form-label" style={{ marginBottom: 0 }}>Password</label>
                      <button
                        type="button"
                        onClick={() => {
                          setAdminForgot(true);
                          setAdminError("");
                          setAdminInfo("");
                        }}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "var(--nse-blue)",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div style={{ marginTop: 6 }}>
                      <PasswordInput
                        required
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Enter admin password"
                      />
                    </div>
                  </div>
                )}
                <button type="submit" disabled={adminBusy} className="btn btn-primary btn-full btn-lg">
                  {adminBusy
                    ? "Please wait..."
                    : adminForgot
                    ? "Send Admin Reset Link"
                    : "Sign In to Admin Console"}
                </button>
                {adminForgot && (
                  <div style={{ marginTop: 12, textAlign: "center" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminForgot(false);
                        setAdminError("");
                        setAdminInfo("");
                      }}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "var(--nse-blue)",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Back to Admin Sign In
                    </button>
                  </div>
                )}
              </form>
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

          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className="badge badge-blue" style={{ padding: "8px 14px", fontSize: 12 }}>
              Payment Mode: {data?.paystackLiveMode ? "Live Gateway Active" : "Bank Transfer (Admin Verify)"}
            </span>
            <button
              type="button"
              className="btn btn-outline-light btn-sm"
              onClick={openSecurityModal}
            >
              Change Password
            </button>
          </div>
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
              {(data?.kpis.pendingReviews || 0) > 0
                ? ` (${data?.kpis.pendingReviews} Pending)`
                : ""}
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "paystack" ? "active" : ""}`}
              onClick={() => setTab("paystack")}
            >
              Orders &amp; Transfers
              {(data?.kpis.pendingTransfers || 0) > 0
                ? ` (${data?.kpis.pendingTransfers} Pending)`
                : ""}
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "payouts" ? "active" : ""}`}
              onClick={() => setTab("payouts")}
            >
              Payouts
              {(data?.kpis.pendingPayouts || 0) > 0
                ? ` (${data?.kpis.pendingPayouts} Pending)`
                : ""}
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
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10,
                        marginBottom: 14,
                      }}
                    >
                      <h2 style={{ fontSize: 20 }}>All Platform Events</h2>
                      {(data?.kpis.pendingReviews || 0) > 0 && (
                        <span className="badge badge-warning">
                          {data?.kpis.pendingReviews} Item(s) Awaiting Admin Review
                        </span>
                      )}
                    </div>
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
                            <th>Actions &amp; Review</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data?.events.map((ev) => {
                            const hasPendingEdit = Boolean(
                              ev.pending_changes_json && ev.pending_changes_json.trim().length > 0
                            );
                            const needsReview = hasPendingEdit || ev.status === "pending";
                            return (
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
                                <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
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
                                  {hasPendingEdit && (
                                    <span className="badge badge-warning">
                                      EDIT PENDING REVIEW
                                    </span>
                                  )}
                                </div>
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
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                  {needsReview && (
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-sm"
                                      onClick={() => setReviewingSlug(ev.slug)}
                                    >
                                      {hasPendingEdit ? "Review Changes" : "Review Submission"}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-black btn-sm"
                                    onClick={() => {
                                      setEditUsePendingDraft(false);
                                      setEditingSlug(ev.slug);
                                    }}
                                  >
                                    Edit Details
                                  </button>
                                  {ev.status === "published" ? (
                                    <button
                                      type="button"
                                      className="btn btn-outline btn-sm"
                                      onClick={() =>
                                        updateEventModeration(ev.slug, { status: "suspended" })
                                      }
                                    >
                                      Pause
                                    </button>
                                  ) : (
                                    !needsReview && (
                                      <button
                                        type="button"
                                        className="btn btn-outline btn-sm"
                                        onClick={() =>
                                          updateEventModeration(ev.slug, { status: "published" })
                                        }
                                      >
                                        Publish
                                      </button>
                                    )
                                  )}
                                </div>
                              </td>
                            </tr>
                            );
                          })}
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
                              <td className="mono">{org.paystack_subaccount_code || "-"}</td>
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

                  <div className="panel">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                      <h2 style={{ fontSize: 20 }}>Official Merch Catalog</h2>
                      {(data?.kpis.pendingMerchReviews || 0) > 0 && (
                        <span className="badge badge-warning">
                          {data?.kpis.pendingMerchReviews} Merch Pending Review
                        </span>
                      )}
                    </div>
                    {!data?.merchItems || data.merchItems.length === 0 ? (
                      <p style={{ fontSize: 13, color: "var(--nse-slate)" }}>No merch items listed yet.</p>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Item</th>
                              <th>Event &amp; Organizer</th>
                              <th>Price</th>
                              <th>Sold / Stock</th>
                              <th>Status</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.merchItems.map((m) => (
                              <tr key={m.id}>
                                <td>
                                  <strong>{m.title}</strong>
                                  <div style={{ fontSize: 11, color: "var(--nse-slate)" }}>
                                    {m.variants.map((v) => v.name).join(" / ")}
                                  </div>
                                </td>
                                <td>
                                  {m.event_title}
                                  <div style={{ fontSize: 11, color: "var(--nse-slate)" }}>
                                    {m.organization_name}
                                  </div>
                                </td>
                                <td className="mono" style={{ fontWeight: 700 }}>{formatNaira(m.price_ngn)}</td>
                                <td className="mono">{m.stock_sold} / {m.stock_total}</td>
                                <td>
                                  <span
                                    className={`badge ${
                                      m.status === "published"
                                        ? "badge-success"
                                        : m.status === "pending"
                                        ? "badge-warning"
                                        : "badge-danger"
                                    }`}
                                  >
                                    {m.status.toUpperCase()}
                                  </span>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    disabled={updatingMerchSlug === m.slug}
                                    className={`btn btn-sm ${m.status === "published" ? "btn-outline" : "btn-primary"}`}
                                    onClick={() =>
                                      handleToggleMerchModeration(
                                        m.slug,
                                        m.status === "published" ? "paused" : "published"
                                      )
                                    }
                                  >
                                    {m.status === "published" ? "Pause" : "Publish"}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: ORDERS & BANK TRANSFER VERIFICATION */}
              {tab === "paystack" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                  <div className="panel">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10,
                        marginBottom: 14,
                      }}
                    >
                      <div>
                        <h2 style={{ fontSize: 20 }}>Bank Transfer Verification Queue</h2>
                        <p style={{ fontSize: 13, color: "var(--nse-slate)", marginTop: 2 }}>
                          Match incoming alerts on Kuda MFB (3003855448) or Moniepoint MFB (6742199751), then approve to mint QR tickets.
                        </p>
                      </div>
                      {(data?.kpis.pendingTransfers || 0) > 0 && (
                        <span className="badge badge-warning">
                          {data?.kpis.pendingTransfers} Transfer(s) Pending
                        </span>
                      )}
                    </div>

                    {data?.orders.filter(
                      (o) =>
                        o.payment_status === "awaiting_verification" ||
                        o.payment_status === "pending_transfer"
                    ).length === 0 &&
                    (data?.merchOrders || []).filter(
                      (o) =>
                        o.payment_status === "awaiting_verification" ||
                        o.payment_status === "pending_transfer"
                    ).length === 0 ? (
                      <div style={{ fontSize: 13, color: "var(--nse-slate)", padding: "14px 0" }}>
                        No pending bank transfers right now.
                      </div>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Reference</th>
                              <th>Buyer &amp; Item / Event</th>
                              <th>Bank &amp; Sender</th>
                              <th>Receipt</th>
                              <th>Amount</th>
                              <th>Status</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data?.orders
                              .filter(
                                (o) =>
                                  o.payment_status === "awaiting_verification" ||
                                  o.payment_status === "pending_transfer"
                              )
                              .map((o) => (
                                <tr key={`ticket-${o.id}`}>
                                  <td className="mono" style={{ fontWeight: 700 }}>
                                    {o.reference}
                                  </td>
                                  <td>
                                    <strong>{o.buyer_name}</strong>
                                    <br />
                                    <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                      {o.buyer_email} · {o.quantity}× {o.tier_name} ({o.event_title})
                                    </span>
                                  </td>
                                  <td>
                                    <strong>{o.transfer_bank || "Not selected yet"}</strong>
                                    <br />
                                    <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                      Sender: {o.transfer_sender_name || o.buyer_name}
                                      {o.transfer_note ? ` · ${o.transfer_note}` : ""}
                                    </span>
                                  </td>
                                  <td>
                                    {o.transfer_receipt_url ? (
                                      <button
                                        type="button"
                                        className="btn btn-black btn-sm"
                                        onClick={() => setReceiptModalOrder(o)}
                                      >
                                        View Receipt
                                      </button>
                                    ) : (
                                      <span style={{ fontSize: 12, color: "var(--nse-slate-light)" }}>
                                        Not uploaded
                                      </span>
                                    )}
                                  </td>
                                  <td className="mono" style={{ fontWeight: 800 }}>
                                    {formatNaira(Number(o.total_ngn))}
                                  </td>
                                  <td>
                                    <span className="badge badge-warning">
                                      {o.payment_status === "awaiting_verification"
                                        ? "BUYER PAID - VERIFY"
                                        : "AWAITING TRANSFER"}
                                    </span>
                                  </td>
                                  <td>
                                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                      <button
                                        type="button"
                                        disabled={verifyingRef === o.reference}
                                        className="btn btn-primary btn-sm"
                                        onClick={() => handleVerifyTransfer(o.reference, "approve")}
                                      >
                                        {verifyingRef === o.reference ? "Issuing..." : "Verify & Issue QR"}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={verifyingRef === o.reference}
                                        className="btn btn-outline btn-sm"
                                        onClick={() => handleVerifyTransfer(o.reference, "decline")}
                                      >
                                        Decline
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            {(data?.merchOrders || [])
                              .filter(
                                (mo) =>
                                  mo.payment_status === "awaiting_verification" ||
                                  mo.payment_status === "pending_transfer"
                              )
                              .map((mo) => {
                                const tierSummary = `${mo.merch_title} (${[
                                  mo.selected_variant,
                                  mo.selected_size ? `Size ${mo.selected_size}` : "",
                                ]
                                  .filter(Boolean)
                                  .join(", ")})`;
                                return (
                                  <tr key={`merch-${mo.id}`}>
                                    <td className="mono" style={{ fontWeight: 700 }}>
                                      <div>{mo.reference}</div>
                                      <span className="badge badge-blue" style={{ marginTop: 4 }}>
                                        MERCH
                                      </span>
                                    </td>
                                    <td>
                                      <strong>{mo.buyer_name}</strong>
                                      <br />
                                      <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                        {mo.buyer_email} · {mo.quantity}× {tierSummary} ({mo.event_title})
                                      </span>
                                    </td>
                                    <td>
                                      <strong>{mo.transfer_bank || "Not selected yet"}</strong>
                                      <br />
                                      <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                        Sender: {mo.transfer_sender_name || mo.buyer_name}
                                        {mo.transfer_note ? ` · ${mo.transfer_note}` : ""}
                                      </span>
                                    </td>
                                    <td>
                                      {mo.transfer_receipt_url ? (
                                        <button
                                          type="button"
                                          className="btn btn-black btn-sm"
                                          onClick={() =>
                                            setReceiptModalOrder({
                                              reference: mo.reference,
                                              buyer_name: mo.buyer_name,
                                              event_title: mo.event_title,
                                              tier_name: tierSummary,
                                              quantity: mo.quantity,
                                              total_ngn: mo.total_ngn,
                                              transfer_bank: mo.transfer_bank,
                                              transfer_sender_name: mo.transfer_sender_name,
                                              transfer_receipt_url: mo.transfer_receipt_url,
                                            })
                                          }
                                        >
                                          View Receipt
                                        </button>
                                      ) : (
                                        <span style={{ fontSize: 12, color: "var(--nse-slate-light)" }}>
                                          Not uploaded
                                        </span>
                                      )}
                                    </td>
                                    <td className="mono" style={{ fontWeight: 800 }}>
                                      {formatNaira(Number(mo.total_ngn))}
                                    </td>
                                    <td>
                                      <span className="badge badge-warning">
                                        {mo.payment_status === "awaiting_verification"
                                          ? "MERCH PAID - VERIFY"
                                          : "AWAITING TRANSFER"}
                                      </span>
                                    </td>
                                    <td>
                                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                        <button
                                          type="button"
                                          disabled={verifyingRef === mo.reference}
                                          className="btn btn-primary btn-sm"
                                          onClick={() => handleVerifyTransfer(mo.reference, "approve")}
                                        >
                                          {verifyingRef === mo.reference ? "Confirming..." : "Verify Merch"}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={verifyingRef === mo.reference}
                                          className="btn btn-outline btn-sm"
                                          onClick={() => handleVerifyTransfer(mo.reference, "decline")}
                                        >
                                          Decline
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="split-grid">
                    <div className="panel">
                      <h2 style={{ fontSize: 20, marginBottom: 14 }}>All Recent Orders</h2>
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
                                      o.payment_status === "paid"
                                        ? "badge-success"
                                        : o.payment_status === "declined"
                                        ? "badge-danger"
                                        : "badge-warning"
                                    }`}
                                  >
                                    {o.payment_status.replace(/_/g, " ").toUpperCase()}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="panel">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                        <h2 style={{ fontSize: 20 }}>Recent Merch Orders</h2>
                      </div>
                      {!data?.merchOrders || data.merchOrders.length === 0 ? (
                        <div style={{ fontSize: 13, color: "var(--nse-slate)" }}>No merch orders yet.</div>
                      ) : (
                        <div className="table-wrap">
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th>Reference</th>
                                <th>Buyer &amp; Merch</th>
                                <th>Amount</th>
                                <th>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {data.merchOrders.map((mo) => (
                                <tr key={mo.id}>
                                  <td className="mono" style={{ fontWeight: 700 }}>
                                    <div>{mo.reference}</div>
                                    {mo.pickup_code && (
                                      <div style={{ fontSize: 11, color: "var(--nse-blue)" }}>
                                        {mo.pickup_code}
                                      </div>
                                    )}
                                  </td>
                                  <td>
                                    <strong>{mo.buyer_name}</strong>
                                    <br />
                                    <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                      {mo.quantity}× {mo.merch_title} ({mo.selected_variant} {mo.selected_size})
                                    </span>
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
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div className="panel">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                        <h2 style={{ fontSize: 20 }}>Payment Audit Log</h2>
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
                            <span className="badge badge-success">Verified</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2B: ORGANIZER PAYOUT REQUESTS */}
              {tab === "payouts" && (
                <div className="panel">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                      marginBottom: 14,
                    }}
                  >
                    <div>
                      <h2 style={{ fontSize: 20 }}>Organizer Payout Requests</h2>
                      <p style={{ fontSize: 13, color: "var(--nse-slate)", marginTop: 4 }}>
                        Review settlement requests from verified organizers. Marking Paid finalizes the payout; Declining returns the amount to the organizer&apos;s available balance.
                      </p>
                    </div>
                    {(data?.kpis.pendingPayouts || 0) > 0 && (
                      <span className="badge badge-warning">
                        {data?.kpis.pendingPayouts} Pending Payout(s)
                      </span>
                    )}
                  </div>

                  {!data?.payouts || data.payouts.length === 0 ? (
                    <div style={{ fontSize: 13, color: "var(--nse-slate)", padding: "18px 0" }}>
                      No organizer payout requests yet.
                    </div>
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Reference</th>
                            <th>Organizer</th>
                            <th>Settlement Bank</th>
                            <th>Amount</th>
                            <th>Status</th>
                            <th>Requested</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.payouts.map((p) => (
                            <tr key={p.id}>
                              <td className="mono" style={{ fontWeight: 700 }}>
                                {p.reference}
                              </td>
                              <td>
                                <strong>{p.organization_name || p.organizer_name}</strong>
                                <br />
                                <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                  {p.organizer_name} · {p.organizer_email}
                                </span>
                              </td>
                              <td>
                                <strong>{p.bank_name}</strong>
                                <br />
                                <span className="mono" style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                  {p.account_number}
                                </span>
                              </td>
                              <td className="mono" style={{ fontWeight: 800 }}>
                                {formatNaira(Number(p.amount_ngn))}
                              </td>
                              <td>
                                <span
                                  className={`badge ${
                                    p.status === "paid"
                                      ? "badge-success"
                                      : p.status === "declined"
                                      ? "badge-danger"
                                      : "badge-warning"
                                  }`}
                                >
                                  {String(p.status || "pending").toUpperCase()}
                                </span>
                              </td>
                              <td>{formatDateTimeShort(p.created_at)}</td>
                              <td>
                                {p.status === "pending" ? (
                                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                    <button
                                      type="button"
                                      disabled={updatingPayoutId === p.id}
                                      className="btn btn-primary btn-sm"
                                      onClick={() => handlePayoutDecision(p.id, "approve")}
                                    >
                                      {updatingPayoutId === p.id ? "Saving..." : "Mark Paid"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={updatingPayoutId === p.id}
                                      className="btn btn-outline btn-sm"
                                      style={{ borderColor: "#ef4444", color: "#b91c1c" }}
                                      onClick={() => handlePayoutDecision(p.id, "decline")}
                                    >
                                      Decline
                                    </button>
                                  </div>
                                ) : (
                                  <span style={{ fontSize: 12, color: "var(--nse-slate-light)" }}>
                                    Finalized
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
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

      <EventEditorModal
        slug={editingSlug}
        mode="admin"
        usePendingDraft={editUsePendingDraft}
        onClose={() => {
          setEditingSlug(null);
          setEditUsePendingDraft(false);
        }}
        onSaved={(msg) => {
          setEditingSlug(null);
          setEditUsePendingDraft(false);
          pushToast(msg);
          loadAdmin();
        }}
      />

      <EventReviewModal
        slug={reviewingSlug}
        onClose={() => setReviewingSlug(null)}
        onReviewed={(msg) => {
          setReviewingSlug(null);
          pushToast(msg);
          loadAdmin();
        }}
        onEditBeforePublish={(slug, usePendingDraft) => {
          setReviewingSlug(null);
          setEditUsePendingDraft(usePendingDraft);
          setEditingSlug(slug);
        }}
      />

      {receiptModalOrder && (
        <div className="modal-backdrop" onClick={() => setReceiptModalOrder(null)}>
          <div
            className="modal-card"
            style={{ maxWidth: 680, width: "100%", maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#8fb7ff" }}>
                  Bank Transfer Receipt
                </div>
                <div className="mono" style={{ fontWeight: 800, fontSize: 17, marginTop: 2 }}>
                  {receiptModalOrder.reference} · {formatNaira(Number(receiptModalOrder.total_ngn))}
                </div>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setReceiptModalOrder(null)}
                aria-label="Close"
              >
                Close
              </button>
            </div>

            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                  gap: 10,
                  padding: 12,
                  borderRadius: 12,
                  background: "var(--nse-alabaster)",
                  border: "1px solid var(--nse-border-light)",
                  fontSize: 13,
                }}
              >
                <div>
                  <div style={{ fontSize: 11, color: "var(--nse-slate-light)", fontWeight: 700 }}>BANK PAID TO</div>
                  <strong>{receiptModalOrder.transfer_bank || "Bank Transfer"}</strong>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "var(--nse-slate-light)", fontWeight: 700 }}>SENDER NAME</div>
                  <strong>{receiptModalOrder.transfer_sender_name || receiptModalOrder.buyer_name}</strong>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: "var(--nse-slate-light)", fontWeight: 700 }}>BUYER / EVENT</div>
                  <strong>{receiptModalOrder.buyer_name}</strong>
                  <div style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                    {receiptModalOrder.quantity}× {receiptModalOrder.tier_name} ({receiptModalOrder.event_title})
                  </div>
                </div>
              </div>

              {receiptModalOrder.transfer_receipt_url && (
                receiptModalOrder.transfer_receipt_url.toLowerCase().endsWith(".pdf") ? (
                  <iframe
                    src={receiptModalOrder.transfer_receipt_url}
                    title="Transfer receipt PDF"
                    style={{ width: "100%", height: 420, border: "1px solid var(--nse-border-light)", borderRadius: 12 }}
                  />
                ) : (
                  <div
                    style={{
                      background: "#070a12",
                      borderRadius: 14,
                      overflow: "hidden",
                      maxHeight: 460,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <img
                      src={receiptModalOrder.transfer_receipt_url}
                      alt={`Transfer receipt for ${receiptModalOrder.reference}`}
                      style={{ width: "100%", maxHeight: 460, objectFit: "contain", display: "block" }}
                    />
                  </div>
                )
              )}

              <div style={{ display: "flex", gap: 10, justifyContent: "space-between", flexWrap: "wrap" }}>
                {receiptModalOrder.transfer_receipt_url && (
                  <a
                    href={receiptModalOrder.transfer_receipt_url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline"
                  >
                    Open Full File
                  </a>
                )}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    disabled={verifyingRef === receiptModalOrder.reference}
                    className="btn btn-outline"
                    style={{ borderColor: "#ef4444", color: "#b91c1c" }}
                    onClick={() => handleVerifyTransfer(receiptModalOrder.reference, "decline")}
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={verifyingRef === receiptModalOrder.reference}
                    className="btn btn-primary"
                    onClick={() => handleVerifyTransfer(receiptModalOrder.reference, "approve")}
                  >
                    {verifyingRef === receiptModalOrder.reference ? "Issuing..." : "Verify & Issue QR"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSecurityModal && (
        <div className="modal-backdrop" onClick={() => setShowSecurityModal(false)}>
          <div
            className="modal-card"
            style={{ maxWidth: 480, width: "100%" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#8fb7ff" }}>
                  Admin Account Security
                </div>
                <div style={{ fontWeight: 800, fontSize: 18, marginTop: 2 }}>
                  Update Login Email &amp; Password
                </div>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowSecurityModal(false)}
                aria-label="Close"
              >
                Close
              </button>
            </div>
            <div className="modal-body">
              {secError && (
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
                  {secError}
                </div>
              )}
              <form onSubmit={handleSecurityUpdate}>
                <div className="form-group">
                  <label className="form-label">Admin Login Email</label>
                  <input
                    className="input"
                    type="email"
                    required
                    value={secEmail}
                    onChange={(e) => setSecEmail(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Current Password</label>
                  <PasswordInput
                    required
                    value={secCurrentPw}
                    onChange={(e) => setSecCurrentPw(e.target.value)}
                    placeholder="Enter current password"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">New Password (min 8 chars, leave blank to keep current)</label>
                  <PasswordInput
                    minLength={8}
                    value={secNewPw}
                    onChange={(e) => setSecNewPw(e.target.value)}
                    placeholder="New strong password"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Confirm New Password</label>
                  <PasswordInput
                    value={secConfirmPw}
                    onChange={(e) => setSecConfirmPw(e.target.value)}
                    placeholder="Repeat new password"
                  />
                </div>
                <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setShowSecurityModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={secBusy} className="btn btn-primary">
                    {secBusy ? "Updating..." : "Save Credentials"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
