"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/components/AuthContext";
import { CoverImageUpload } from "@/components/CoverImageUpload";
import { GalleryImagesUpload } from "@/components/GalleryImagesUpload";
import { EventEditorModal } from "@/components/EventEditorModal";
import { QrCameraScanner } from "@/components/QrCameraScanner";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { PasswordInput } from "@/components/PasswordInput";
import { buildPortalUrl, getPortalDisplayDomain } from "@/lib/subdomains";
import { NIGERIA_CITIES } from "@/lib/site";
import {
  EVENT_VIBES,
  formatDateTimeShort,
  formatEventDate,
  formatNaira,
} from "@/lib/format";

interface OrganizerOverview {
  organizer: {
    id: number;
    name: string;
    organization_name: string;
    verified: number;
    paystack_subaccount_code: string;
    bank_name: string;
    account_number: string;
  };
  kpis: {
    grossRevenueNgn: number;
    totalTicketsSold: number;
    activeEvents: number;
    checkedInCount: number;
    totalAttendeesCount: number;
    paidOutNgn: number;
    pendingPayoutsNgn?: number;
    availableBalanceNgn: number;
    merchRevenueNgn?: number;
    merchSoldCount?: number;
  };
  events: Array<{
    id: number;
    slug: string;
    title: string;
    vibe: string;
    city: string;
    venue: string;
    event_date: string;
    status: string;
    total_capacity: number;
    total_sold: number;
    gross_revenue_ngn: number;
    pending_changes_json?: string | null;
    review_note?: string;
  }>;
  attendees: Array<{
    id: number;
    ticket_code: string;
    holder_name: string;
    holder_email: string;
    event_title: string;
    tier_name: string;
    price_ngn: number;
    checked_in: number;
    checked_in_at: string | null;
  }>;
  payouts: Array<{
    id: number;
    amount_ngn: number;
    bank_name: string;
    account_number: string;
    reference: string;
    status: string;
    created_at: string;
  }>;
  merchItems?: Array<{
    id: number;
    slug: string;
    event_id: number;
    event_title?: string;
    event_slug?: string;
    title: string;
    description: string;
    price_ngn: number;
    stock_total: number;
    stock_sold: number;
    remaining: number;
    sizes: string[];
    variants: Array<{ name: string; image: string }>;
    images: string[];
    fulfillment_note: string;
    status: string;
    created_at: string;
  }>;
  merchOrders?: Array<{
    id: number;
    reference: string;
    merch_title: string;
    event_title: string;
    event_slug: string;
    buyer_name: string;
    buyer_email: string;
    buyer_phone: string;
    selected_variant: string;
    selected_size: string;
    quantity: number;
    total_ngn: number;
    delivery_method: string;
    delivery_address: string;
    payment_status: string;
    pickup_code: string;
    fulfilled: number;
    created_at: string;
  }>;
}

export default function OrganizerPage() {
  const { host, user, loading: authLoading, refreshUser, pushToast } =
    useAuth();

  // Dedicated Organizer Auth Gate State
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authOrgName, setAuthOrgName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authForgot, setAuthForgot] = useState(false);
  const [authInfo, setAuthInfo] = useState("");

  const [tab, setTab] = useState<"events" | "create" | "merch" | "checkin" | "payouts">("events");
  const [data, setData] = useState<OrganizerOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);

  // Create Event Form State
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [vibe, setVibe] = useState<string>("Parties");
  const [city, setCity] = useState("Lagos");
  const [comingSoon, setComingSoon] = useState(false);
  const [venue, setVenue] = useState("");
  const [address, setAddress] = useState("");
  const [eventDate, setEventDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 86400 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [doorsOpen, setDoorsOpen] = useState("9:00 PM");
  const [coverImage, setCoverImage] = useState("");
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [performersText, setPerformersText] = useState("");
  const [highlightsText, setHighlightsText] = useState(
    "Express QR Gate Entry, Top DJs, VIP Bottle Service"
  );
  const [tiers, setTiers] = useState([
    { name: "Standard Wave", description: "General arena entry", price_ngn: 12000, quantity_total: 200, perks: "Instant QR Pass, Arena Access" },
    { name: "VIP Lounge", description: "Priority deck + welcome drink", price_ngn: 35000, quantity_total: 60, perks: "VIP Deck, Express Lane, Welcome Cocktail" },
  ]);
  const [creating, setCreating] = useState(false);

  // QR Gate Check-In State
  const [scanCode, setScanCode] = useState("");
  const [scanResult, setScanResult] = useState<{
    ok: boolean;
    message: string;
    already?: boolean;
  } | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  // Payouts & Bank State
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [payoutAmount, setPayoutAmount] = useState<string>("");
  const [savingBank, setSavingBank] = useState(false);
  const [requestingPayout, setRequestingPayout] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  // Organizer Merch Builder State
  const [merchEventId, setMerchEventId] = useState<string>("");
  const [merchTitle, setMerchTitle] = useState("");
  const [merchPrice, setMerchPrice] = useState("15000");
  const [merchStock, setMerchStock] = useState("100");
  const [merchSizes, setMerchSizes] = useState("S, M, L, XL, XXL");
  const [merchDescription, setMerchDescription] = useState("");
  const [merchFulfillmentNote, setMerchFulfillmentNote] = useState(
    "Free pickup at the event merch desk or coordinate delivery via WhatsApp after payment verification."
  );
  const [merchVariants, setMerchVariants] = useState<Array<{ name: string; image: string }>>([
    { name: "Default Edition", image: "" },
  ]);
  const [creatingMerch, setCreatingMerch] = useState(false);
  const [updatingMerchSlug, setUpdatingMerchSlug] = useState<string | null>(null);
  const [updatingMerchOrderRef, setUpdatingMerchOrderRef] = useState<string | null>(null);

  const canAccess = user?.role === "organizer";

  const loadDashboard = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    try {
      const res = await fetch("/api/organizer/overview", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as OrganizerOverview;
        setData(json);
        if (json.organizer.bank_name) setBankName(json.organizer.bank_name);
        if (json.organizer.account_number) setAccountNumber(json.organizer.account_number);
        if (json.events.length > 0) {
          setMerchEventId((prev) => prev || String(json.events[0].id));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [canAccess]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!coverImage.trim()) {
      pushToast("Please upload a cover photo / flyer for your event.", "error");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          tagline,
          description,
          vibe,
          city,
          coming_soon: comingSoon,
          venue: comingSoon ? "Coming Soon" : venue,
          address: comingSoon ? "Coming Soon" : address,
          event_date: comingSoon ? "COMING_SOON" : eventDate,
          doors_open: comingSoon ? "Coming Soon" : doorsOpen,
          cover_image: coverImage,
          gallery_images: galleryImages,
          performers: performersText.split(",").map((s) => s.trim()).filter(Boolean),
          highlights: highlightsText.split(",").map((s) => s.trim()).filter(Boolean),
          tiers: tiers.map((t) => ({
            name: t.name,
            description: t.description,
            price_ngn: Number(t.price_ngn),
            quantity_total: Number(t.quantity_total),
            perks: t.perks.split(",").map((p) => p.trim()).filter(Boolean),
          })),
        }),
      });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Could not create event.", "error");
        return;
      }
      pushToast(
        out.status === "published"
          ? "Event is LIVE on No Stress Entertainment!"
          : "Event submitted for Admin approval!"
      );
      setTitle("");
      setTagline("");
      setDescription("");
      setComingSoon(false);
      setVenue("");
      setAddress("");
      setCoverImage("");
      setGalleryImages([]);
      setPerformersText("");
      await loadDashboard();
      setTab("events");
    } finally {
      setCreating(false);
    }
  }

  async function handleVerifyGate(codeOverride?: string) {
    const code = (codeOverride ?? scanCode).trim();
    if (!code) return;
    setCheckingIn(true);
    setScanResult(null);
    try {
      const res = await fetch("/api/tickets/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket_code: code }),
      });
      const out = await res.json();
      if (!res.ok) {
        setScanResult({ ok: false, message: out.error || "Invalid ticket code." });
        return;
      }
      setScanResult({
        ok: true,
        already: out.alreadyCheckedIn,
        message: out.message,
      });
      await loadDashboard();
    } finally {
      setCheckingIn(false);
    }
  }

  async function handleSaveBank(e: React.FormEvent) {
    e.preventDefault();
    setSavingBank(true);
    try {
      const res = await fetch("/api/organizer/payouts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bank_name: bankName, account_number: accountNumber }),
      });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Could not save bank details.", "error");
        return;
      }
      pushToast(`Settlement subaccount connected: ${out.paystack_subaccount_code}`);
      await refreshUser();
      await loadDashboard();
    } finally {
      setSavingBank(false);
    }
  }

  async function handleRequestPayout(e: React.FormEvent) {
    e.preventDefault();
    const available = Number(data?.kpis.availableBalanceNgn || 0);
    const amountNum = Math.round(Number(payoutAmount) || 0);
    if (amountNum < 5000) {
      pushToast("Minimum payout request is ₦5,000.", "error");
      return;
    }
    if (amountNum > available) {
      pushToast(
        `Cannot withdraw more than your available balance of ${formatNaira(available)}.`,
        "error"
      );
      return;
    }

    setRequestingPayout(true);
    try {
      const res = await fetch("/api/organizer/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount_ngn: amountNum }),
      });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Could not submit payout request.", "error");
        return;
      }
      setPayoutAmount("");
      pushToast(out.message || `Payout request submitted! Ref: ${out.reference}`);
      await loadDashboard();
    } finally {
      setRequestingPayout(false);
    }
  }

  async function handleCreateMerch(e: React.FormEvent) {
    e.preventDefault();
    const cleanVariants = merchVariants
      .map((v) => ({ name: v.name.trim(), image: v.image.trim() }))
      .filter((v) => Boolean(v.name && v.image));

    if (!merchEventId) {
      pushToast("Please select which event this merch belongs to.", "error");
      return;
    }
    if (cleanVariants.length === 0) {
      pushToast("Upload at least one merch photo and enter its color/variant name.", "error");
      return;
    }

    setCreatingMerch(true);
    try {
      const res = await fetch("/api/merch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_id: Number(merchEventId),
          title: merchTitle,
          description: merchDescription,
          price_ngn: Number(merchPrice) || 0,
          stock_total: Number(merchStock) || 50,
          sizes: merchSizes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          variants: cleanVariants,
          fulfillment_note: merchFulfillmentNote,
        }),
      });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Could not publish merch.", "error");
        return;
      }
      pushToast(out.message || "Merch item added!");
      setMerchTitle("");
      setMerchDescription("");
      setMerchVariants([{ name: "Default Edition", image: "" }]);
      await loadDashboard();
    } finally {
      setCreatingMerch(false);
    }
  }

  async function handleToggleMerchStatus(slug: string, nextStatus: "published" | "paused") {
    setUpdatingMerchSlug(slug);
    try {
      const res = await fetch(`/api/merch/${slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Could not update merch status.", "error");
        return;
      }
      pushToast(nextStatus === "published" ? "Merch item published." : "Merch item paused.");
      await loadDashboard();
    } finally {
      setUpdatingMerchSlug(null);
    }
  }

  async function handleDeleteMerch(slug: string) {
    setUpdatingMerchSlug(slug);
    try {
      const res = await fetch(`/api/merch/${slug}`, { method: "DELETE" });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Could not delete merch item.", "error");
        return;
      }
      pushToast(out.message || "Merch item deleted.");
      await loadDashboard();
    } finally {
      setUpdatingMerchSlug(null);
    }
  }

  async function handleToggleMerchOrderFulfilled(reference: string, nextFulfilled: boolean) {
    setUpdatingMerchOrderRef(reference);
    try {
      const res = await fetch("/api/merch/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, fulfilled: nextFulfilled }),
      });
      const out = await res.json();
      if (!res.ok) {
        pushToast(out.error || "Could not update fulfillment.", "error");
        return;
      }
      pushToast(out.message || "Merch order updated.");
      await loadDashboard();
    } finally {
      setUpdatingMerchOrderRef(null);
    }
  }

  async function handleOrganizerAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    setAuthInfo("");
    try {
      if (authForgot) {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: authEmail }),
        });
        const out = await res.json();
        if (!res.ok) {
          setAuthError(out.error || "Could not send password reset link.");
          return;
        }
        setAuthInfo(out.message || "Reset link sent if an organizer account matches that email.");
        return;
      }

      const endpoint = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        authMode === "login"
          ? { email: authEmail, password: authPassword }
          : {
              name: authName,
              organization_name: authOrgName,
              email: authEmail,
              phone: authPhone,
              password: authPassword,
              role: "organizer",
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const out = await res.json();
      if (!res.ok) {
        setAuthError(out.error || "Organizer authentication failed.");
        return;
      }
      await refreshUser();
      pushToast(
        authMode === "login"
          ? `Welcome back to Organizer Studio, ${out.user.name}!`
          : `Organizer brand ${out.user.organization_name || out.user.name} registered!`
      );
    } catch {
      setAuthError("Network error. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  if (authLoading) {
    return (
      <main className="container" style={{ padding: "64px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 48 }}>
          Loading Organizer Studio...
        </div>
      </main>
    );
  }

  if (!canAccess) {
    const organizerDomain = getPortalDisplayDomain("organizer", host);
    return (
      <main>
        <section className="portal-header">
          <div className="container">
            <div className="eyebrow">Dedicated Subdomain · {organizerDomain}</div>
            <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", color: "#fff" }}>
              No Stress Organizer Portal
            </h1>
            <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, maxWidth: 620 }}>
              Isolated workspace for promoters, venues, and festival producers to publish multi-tier events, scan QR passes at the gate, and receive automated bank settlements.
            </p>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="panel" style={{ maxWidth: 520, margin: "0 auto", padding: 34 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 20 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${authMode === "login" ? "btn-black" : "btn-outline"}`}
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError("");
                  }}
                >
                  Organizer Sign In
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${authMode === "register" ? "btn-black" : "btn-outline"}`}
                  onClick={() => {
                    setAuthMode("register");
                    setAuthError("");
                  }}
                >
                  Register Brand
                </button>
              </div>

              <h2 style={{ fontSize: 22, marginBottom: 6 }}>
                {authMode === "login" ? "Sign in to Organizer Studio" : "Onboard Your Event Brand"}
              </h2>
              <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 18 }}>
                {authMode === "login"
                  ? "Enter your registered organizer email and password."
                  : "Create your dedicated promoter workspace on No Stress Entertainment."}
              </p>

              {authError && (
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
                  {authError}
                </div>
              )}

              {authInfo && (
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
                  {authInfo}
                </div>
              )}

              <form onSubmit={handleOrganizerAuth}>
                {authForgot && (
                  <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 14, lineHeight: 1.55 }}>
                    Enter your Organizer email to receive a one-time password reset link (valid for 20 minutes).
                  </p>
                )}

                {!authForgot && authMode === "register" && (
                  <>
                    <div className="form-group">
                      <label className="form-label">Contact Full Name</label>
                      <input
                        className="input"
                        required
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder="Your full name"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Brand / Promoter Name</label>
                      <input
                        className="input"
                        required
                        value={authOrgName}
                        onChange={(e) => setAuthOrgName(e.target.value)}
                        placeholder="Your organization or brand name"
                      />
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label className="form-label">Organizer Email</label>
                  <input
                    className="input"
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="organizer@yourbrand.ng"
                  />
                </div>

                {!authForgot && authMode === "register" && (
                  <div className="form-group">
                    <label className="form-label">Phone / WhatsApp</label>
                    <input
                      className="input"
                      value={authPhone}
                      onChange={(e) => setAuthPhone(e.target.value)}
                      placeholder="+234 803 000 0000"
                    />
                  </div>
                )}

                {!authForgot && (
                  <div className="form-group">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label className="form-label" style={{ marginBottom: 0 }}>Password</label>
                      {authMode === "login" && (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthForgot(true);
                            setAuthError("");
                            setAuthInfo("");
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
                      )}
                    </div>
                    <div style={{ marginTop: 6 }}>
                      <PasswordInput
                        required
                        minLength={6}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="Enter password"
                      />
                    </div>
                  </div>
                )}

                <button type="submit" disabled={authBusy} className="btn btn-primary btn-full btn-lg">
                  {authBusy
                    ? "Please wait..."
                    : authForgot
                    ? "Send Organizer Reset Link"
                    : authMode === "login"
                    ? "Sign In to Organizer Portal"
                    : "Create Organizer Account"}
                </button>

                {!authForgot && authMode === "register" && (
                  <p style={{ marginTop: 10, fontSize: 11, color: "var(--nse-slate)", textAlign: "center", lineHeight: 1.5 }}>
                    By creating an organizer account, you agree to our{" "}
                    <a
                      href={buildPortalUrl("public", host, "/legal#organizers")}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: "var(--nse-blue)", fontWeight: 700 }}
                    >
                      Organizer Terms
                    </a>{" "}
                    and{" "}
                    <a
                      href={buildPortalUrl("public", host, "/legal#privacy")}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: "var(--nse-blue)", fontWeight: 700 }}
                    >
                      Privacy Policy
                    </a>
                    .
                  </p>
                )}

                {authForgot && (
                  <div style={{ marginTop: 12, textAlign: "center" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthForgot(false);
                        setAuthError("");
                        setAuthInfo("");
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
                      Back to Organizer Sign In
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
            <div className="eyebrow">
              Organizer Workspace · {data?.organizer.organization_name || user.name}
            </div>
            <h1 style={{ fontSize: "clamp(28px, 3.8vw, 38px)", color: "#fff" }}>
              Events, QR Gate Check-In &amp; Payouts
            </h1>
            <p style={{ fontSize: 13, color: "var(--nse-muted-dark)", marginTop: 6 }}>
              Subaccount:{" "}
              <span className="mono" style={{ color: "#fff" }}>
                {data?.organizer.paystack_subaccount_code || "Not linked yet"}
              </span>{" "}
              · Status:{" "}
              <strong style={{ color: data?.organizer.verified ? "#6ef2b8" : "#ffd166" }}>
                {data?.organizer.verified ? "Verified Partner" : "Pending Admin Review"}
              </strong>
            </p>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => setShowPasswordModal(true)}
              className="btn btn-outline-light btn-sm"
            >
              Change Password
            </button>
            <button
              type="button"
              onClick={() => setTab("create")}
              className="btn btn-primary"
            >
              Publish New Event
            </button>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 30 }}>
        <div className="container">
          {data && (
            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">Gross Ticket Sales</div>
                <div className="kpi-value">{formatNaira(data.kpis.grossRevenueNgn)}</div>
                <div style={{ fontSize: 12, color: "var(--nse-blue)", fontWeight: 600, marginTop: 4 }}>
                  Across {data.kpis.activeEvents} Live Event(s)
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Total Tickets Sold</div>
                <div className="kpi-value">{data.kpis.totalTicketsSold.toLocaleString()}</div>
                <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 4 }}>
                  Serialized QR Passes
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Gate Check-Ins</div>
                <div className="kpi-value" style={{ color: "var(--nse-blue)" }}>
                  {data.kpis.checkedInCount} / {data.kpis.totalAttendeesCount}
                </div>
                <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 4 }}>
                  Recent Scannable Roster
                </div>
              </div>
              <div className="kpi-card dark">
                <div className="kpi-label">Available Settlement</div>
                <div className="kpi-value">{formatNaira(data.kpis.availableBalanceNgn)}</div>
                <div style={{ fontSize: 12, color: "#6ba4ff", fontWeight: 600, marginTop: 4 }}>
                  Paid Out: {formatNaira(data.kpis.paidOutNgn)}
                </div>
              </div>
            </div>
          )}

          <div className="tabs-strip">
            <button
              type="button"
              className={`tab-btn ${tab === "events" ? "active" : ""}`}
              onClick={() => setTab("events")}
            >
              Managed Events ({data?.events.length || 0})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "create" ? "active" : ""}`}
              onClick={() => setTab("create")}
            >
              Publish New Event
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "merch" ? "active" : ""}`}
              onClick={() => setTab("merch")}
            >
              Merch Store ({data?.merchItems?.length || 0})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "checkin" ? "active" : ""}`}
              onClick={() => setTab("checkin")}
            >
              QR Gate Check-In &amp; Guestlist
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "payouts" ? "active" : ""}`}
              onClick={() => setTab("payouts")}
            >
              Payouts &amp; Settlements
            </button>
          </div>

          {loading && !data ? (
            <div className="panel" style={{ textAlign: "center", padding: 48 }}>
              Loading organizer metrics...
            </div>
          ) : (
            <>
              {/* TAB 1: MANAGED EVENTS */}
              {tab === "events" && (
                <div className="panel">
                  <h2 style={{ fontSize: 20, marginBottom: 16 }}>Your Event Portfolio</h2>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Event</th>
                          <th>Date &amp; Venue</th>
                          <th>Vibe</th>
                          <th>Sold / Capacity</th>
                          <th>Gross Revenue</th>
                          <th>Status</th>
                          <th>Storefront</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data?.events.map((ev) => {
                          const pct =
                            ev.total_capacity > 0
                              ? Math.min(100, Math.round((ev.total_sold / ev.total_capacity) * 100))
                              : 0;
                          return (
                            <tr key={ev.id}>
                              <td>
                                <strong>{ev.title}</strong>
                              </td>
                              <td>
                                {formatEventDate(ev.event_date)}
                                <br />
                                <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                  {ev.venue}, {ev.city}
                                </span>
                              </td>
                              <td>
                                <span className="badge badge-blue">{ev.vibe}</span>
                              </td>
                              <td>
                                <div className="mono" style={{ fontSize: 12, fontWeight: 700 }}>
                                  {ev.total_sold} / {ev.total_capacity} ({pct}%)
                                </div>
                                <div
                                  style={{
                                    width: 110,
                                    height: 6,
                                    background: "var(--nse-ice)",
                                    borderRadius: 99,
                                    marginTop: 4,
                                    overflow: "hidden",
                                  }}
                                >
                                  <div
                                    style={{
                                      width: `${pct}%`,
                                      height: "100%",
                                      background: "var(--nse-blue)",
                                    }}
                                  />
                                </div>
                              </td>
                              <td className="mono" style={{ fontWeight: 800 }}>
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
                                    {ev.status === "pending"
                                      ? "PENDING REVIEW"
                                      : ev.status.toUpperCase()}
                                  </span>
                                  {ev.pending_changes_json && ev.pending_changes_json.trim().length > 0 && (
                                    <span className="badge badge-warning">
                                      EDITS PENDING REVIEW
                                    </span>
                                  )}
                                  {ev.review_note && (
                                    <span style={{ fontSize: 11, color: "var(--nse-danger)", maxWidth: 180 }}>
                                      Admin note: {ev.review_note}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                  <button
                                    type="button"
                                    className="btn btn-black btn-sm"
                                    onClick={() => setEditingSlug(ev.slug)}
                                  >
                                    Edit Details
                                  </button>
                                  <a
                                    href={buildPortalUrl("public", host, `/events/${ev.slug}`)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn btn-outline btn-sm"
                                  >
                                    View
                                  </a>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 2: PUBLISH NEW EVENT */}
              {tab === "create" && (
                <div className="panel" style={{ maxWidth: 820 }}>
                  <h2 style={{ fontSize: 22, marginBottom: 6 }}>Publish a New Ticketed Experience</h2>
                  <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 20 }}>
                    Every new event and edit request goes through No Stress HQ Admin review before publishing live.
                  </p>

                  <form onSubmit={handleCreateEvent}>
                    <div className="form-row-2">
                      <div className="form-group">
                        <label className="form-label">Event Title</label>
                        <input
                          className="input"
                          required
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="e.g. Saturday Shutdown Party"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Short Tagline</label>
                        <input
                          className="input"
                          value={tagline}
                          onChange={(e) => setTagline(e.target.value)}
                          placeholder="Top DJs, bottle service, zero gate queues."
                        />
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label className="form-label">Vibe Category</label>
                        <select
                          className="select"
                          value={vibe}
                          onChange={(e) => setVibe(e.target.value)}
                        >
                          {EVENT_VIBES.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">City / State (Nigeria)</label>
                        <select
                          className="select"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                        >
                          {NIGERIA_CITIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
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
                            ? "Active: Date, time, and venue will all display as Coming Soon."
                            : "Toggle on if date, time, and venue are not finalized yet."}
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
                          placeholder="e.g. Main Arena or Event Center"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Street Address</label>
                        <input
                          className="input"
                          disabled={comingSoon}
                          value={comingSoon ? "Coming Soon" : address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Street address, area, state"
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
                          placeholder="6:30 PM"
                        />
                      </div>
                    </div>

                    <CoverImageUpload
                      value={coverImage}
                      onChange={setCoverImage}
                      required
                      label="Event Cover Photo / Flyer"
                    />

                    <GalleryImagesUpload
                      value={galleryImages}
                      onChange={setGalleryImages}
                    />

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

                    <div className="form-group">
                      <label className="form-label">Full Event Description</label>
                      <textarea
                        className="textarea"
                        rows={3}
                        required
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Describe the music, atmosphere, dress code, and hospitality..."
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Highlights (Comma-separated)</label>
                      <input
                        className="input"
                        value={highlightsText}
                        onChange={(e) => setHighlightsText(e.target.value)}
                      />
                    </div>

                    {/* Dynamic Ticket Tiers */}
                    <div style={{ marginTop: 22, marginBottom: 18 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <h3 style={{ fontSize: 17 }}>Ticket Tiers (NGN)</h3>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() =>
                            setTiers((prev) => [
                              ...prev,
                              {
                                name: "VIP Table",
                                description: "Reserved group seating",
                                price_ngn: 150000,
                                quantity_total: 15,
                                perks: "6 Passes, Bottle Service",
                              },
                            ])
                          }
                        >
                          Add Tier
                        </button>
                      </div>

                      {tiers.map((t, idx) => (
                        <div
                          key={idx}
                          style={{
                            padding: 14,
                            borderRadius: 12,
                            background: "var(--nse-alabaster)",
                            border: "1px solid var(--nse-border-light)",
                            marginBottom: 10,
                          }}
                        >
                          <div className="form-row-2">
                            <div className="form-group" style={{ marginBottom: 8 }}>
                              <label className="form-label">Tier Name</label>
                              <input
                                className="input"
                                required
                                value={t.name}
                                onChange={(e) => {
                                  const next = [...tiers];
                                  next[idx].name = e.target.value;
                                  setTiers(next);
                                }}
                              />
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) auto", gap: 8, alignItems: "end", marginBottom: 8 }}>
                              <div>
                                <label className="form-label">Price (₦)</label>
                                <input
                                  className="input mono"
                                  type="number"
                                  min={0}
                                  required
                                  value={t.price_ngn}
                                  onChange={(e) => {
                                    const next = [...tiers];
                                    next[idx].price_ngn = Number(e.target.value);
                                    setTiers(next);
                                  }}
                                />
                              </div>
                              <div>
                                <label className="form-label">Capacity</label>
                                <input
                                  className="input mono"
                                  type="number"
                                  min={1}
                                  required
                                  value={t.quantity_total}
                                  onChange={(e) => {
                                    const next = [...tiers];
                                    next[idx].quantity_total = Number(e.target.value);
                                    setTiers(next);
                                  }}
                                />
                              </div>
                              {tiers.length > 1 && (
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => setTiers(tiers.filter((_, i) => i !== idx))}
                                  aria-label="Remove tier"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="form-row-2">
                            <input
                              className="input"
                              placeholder="Short tier description"
                              value={t.description}
                              onChange={(e) => {
                                const next = [...tiers];
                                next[idx].description = e.target.value;
                                setTiers(next);
                              }}
                            />
                            <input
                              className="input"
                              placeholder="Perks (comma-separated)"
                              value={t.perks}
                              onChange={(e) => {
                                const next = [...tiers];
                                next[idx].perks = e.target.value;
                                setTiers(next);
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <button type="submit" disabled={creating} className="btn btn-primary btn-lg">
                      {creating ? "Publishing Event..." : "Publish Event & Enable Ticket Sales"}
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 2B: MERCH STORE BUILDER & ORDERS */}
              {tab === "merch" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                  <div className="panel" style={{ maxWidth: 860 }}>
                    <h2 style={{ fontSize: 22, marginBottom: 6 }}>Add Event Merch</h2>
                    <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 20 }}>
                      Connect official merch (T-shirts, hoodies, caps, bundles) directly to one of your events. Customers can shop from your event page or on the dedicated Merch page using verified Bank Transfer checkout.
                    </p>

                    {!data?.events || data.events.length === 0 ? (
                      <div style={{ fontSize: 14, color: "var(--nse-slate)" }}>
                        Publish an event first before connecting merch items to it.
                      </div>
                    ) : (
                      <form onSubmit={handleCreateMerch}>
                        <div className="form-row-2">
                          <div className="form-group">
                            <label className="form-label">Connected Event</label>
                            <select
                              className="select"
                              required
                              value={merchEventId}
                              onChange={(e) => setMerchEventId(e.target.value)}
                            >
                              {data.events.map((ev) => (
                                <option key={ev.id} value={String(ev.id)}>
                                  {ev.title}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="form-group">
                            <label className="form-label">Merch Item Title</label>
                            <input
                              className="input"
                              required
                              value={merchTitle}
                              onChange={(e) => setMerchTitle(e.target.value)}
                              placeholder="e.g. Official Event Graphic Tee"
                            />
                          </div>
                        </div>

                        <div className="form-row-2">
                          <div className="form-group">
                            <label className="form-label">Unit Price (₦ NGN)</label>
                            <input
                              className="input mono"
                              type="number"
                              min={0}
                              required
                              value={merchPrice}
                              onChange={(e) => setMerchPrice(e.target.value)}
                            />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Total Stock Quantity</label>
                            <input
                              className="input mono"
                              type="number"
                              min={1}
                              max={10000}
                              required
                              value={merchStock}
                              onChange={(e) => setMerchStock(e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="form-group">
                          <label className="form-label">Available Sizes (Comma separated)</label>
                          <input
                            className="input"
                            value={merchSizes}
                            onChange={(e) => setMerchSizes(e.target.value)}
                            placeholder="S, M, L, XL, XXL"
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Product Description</label>
                          <textarea
                            className="textarea"
                            rows={3}
                            required
                            value={merchDescription}
                            onChange={(e) => setMerchDescription(e.target.value)}
                            placeholder="Fabric weight, fit details, print finish..."
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Pickup / Delivery Note</label>
                          <input
                            className="input"
                            value={merchFulfillmentNote}
                            onChange={(e) => setMerchFulfillmentNote(e.target.value)}
                            placeholder="Free pickup at the venue merch desk..."
                          />
                        </div>

                        <div style={{ marginTop: 18, marginBottom: 18 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                            <h3 style={{ fontSize: 16 }}>Color Variants &amp; Product Photos</h3>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() =>
                                setMerchVariants((prev) => [
                                  ...prev,
                                  { name: `Option ${prev.length + 1}`, image: "" },
                                ])
                              }
                            >
                              + Add Color / Photo
                            </button>
                          </div>

                          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                            {merchVariants.map((variant, idx) => (
                              <div
                                key={idx}
                                style={{
                                  padding: 14,
                                  borderRadius: 14,
                                  background: "var(--nse-alabaster)",
                                  border: "1px solid var(--nse-border-light)",
                                }}
                              >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                                  <div style={{ flex: "1 1 200px" }}>
                                    <label className="form-label">Color / Variant Name</label>
                                    <input
                                      className="input"
                                      required
                                      value={variant.name}
                                      onChange={(e) => {
                                        const next = [...merchVariants];
                                        next[idx] = { ...next[idx], name: e.target.value };
                                        setMerchVariants(next);
                                      }}
                                      placeholder="e.g. White, Black"
                                    />
                                  </div>
                                  {merchVariants.length > 1 && (
                                    <button
                                      type="button"
                                      className="btn btn-outline btn-sm"
                                      onClick={() =>
                                        setMerchVariants((prev) => prev.filter((_, i) => i !== idx))
                                      }
                                    >
                                      Remove Variant
                                    </button>
                                  )}
                                </div>

                                <CoverImageUpload
                                  folder="merch"
                                  label={`Photo for ${variant.name || `Variant ${idx + 1}`}`}
                                  buttonLabel="Upload Product Photo"
                                  helperText="Square or portrait product photos display clean and uncropped."
                                  value={variant.image}
                                  onChange={(url) => {
                                    const next = [...merchVariants];
                                    next[idx] = { ...next[idx], image: url };
                                    setMerchVariants(next);
                                  }}
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        <button type="submit" disabled={creatingMerch} className="btn btn-primary btn-lg">
                          {creatingMerch ? "Publishing Merch..." : "Publish Merch to Event"}
                        </button>
                      </form>
                    )}
                  </div>

                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 14 }}>Your Merch Catalog</h2>
                    {!data?.merchItems || data.merchItems.length === 0 ? (
                      <p style={{ fontSize: 13, color: "var(--nse-slate)" }}>
                        No merch items connected to your events yet.
                      </p>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Item</th>
                              <th>Connected Event</th>
                              <th>Price</th>
                              <th>Sold / Stock</th>
                              <th>Status</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.merchItems.map((m) => (
                              <tr key={m.id}>
                                <td>
                                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    {m.images[0] && (
                                      <img
                                        src={m.images[0]}
                                        alt={m.title}
                                        style={{
                                          width: 42,
                                          height: 42,
                                          borderRadius: 8,
                                          objectFit: "contain",
                                          background: "#070a12",
                                          flexShrink: 0,
                                        }}
                                      />
                                    )}
                                    <div>
                                      <strong>{m.title}</strong>
                                      <div style={{ fontSize: 11, color: "var(--nse-slate)" }}>
                                        {m.variants.map((v) => v.name).join(" / ")} · {m.sizes.join(", ")}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td>{m.event_title}</td>
                                <td className="mono" style={{ fontWeight: 700 }}>
                                  {formatNaira(m.price_ngn)}
                                </td>
                                <td className="mono">
                                  {m.stock_sold} / {m.stock_total}
                                </td>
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
                                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                    {m.status !== "pending" && (
                                      <button
                                        type="button"
                                        disabled={updatingMerchSlug === m.slug}
                                        className="btn btn-outline btn-sm"
                                        onClick={() =>
                                          handleToggleMerchStatus(
                                            m.slug,
                                            m.status === "published" ? "paused" : "published"
                                          )
                                        }
                                      >
                                        {m.status === "published" ? "Pause" : "Publish"}
                                      </button>
                                    )}
                                    {m.event_slug && (
                                      <a
                                        href={buildPortalUrl("public", host, `/merch?event=${encodeURIComponent(m.event_slug)}`)}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="btn btn-black btn-sm"
                                      >
                                        View Store
                                      </a>
                                    )}
                                    {m.stock_sold === 0 && (
                                      <button
                                        type="button"
                                        disabled={updatingMerchSlug === m.slug}
                                        className="btn btn-outline btn-sm"
                                        onClick={() => handleDeleteMerch(m.slug)}
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 14 }}>Merch Orders &amp; Fulfillment</h2>
                    {!data?.merchOrders || data.merchOrders.length === 0 ? (
                      <p style={{ fontSize: 13, color: "var(--nse-slate)" }}>
                        No merch orders yet.
                      </p>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Reference &amp; Code</th>
                              <th>Buyer</th>
                              <th>Item &amp; Option</th>
                              <th>Fulfillment</th>
                              <th>Total</th>
                              <th>Payment</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.merchOrders.map((mo) => (
                              <tr key={mo.id}>
                                <td>
                                  <div className="mono" style={{ fontWeight: 700 }}>{mo.reference}</div>
                                  {mo.pickup_code && (
                                    <div className="mono" style={{ fontSize: 12, color: "var(--nse-blue)", fontWeight: 800 }}>
                                      {mo.pickup_code}
                                    </div>
                                  )}
                                </td>
                                <td>
                                  <strong>{mo.buyer_name}</strong>
                                  <div style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                    {mo.buyer_phone || mo.buyer_email}
                                  </div>
                                </td>
                                <td>
                                  <strong>{mo.quantity}× {mo.merch_title}</strong>
                                  <div style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                    {[mo.selected_variant, mo.selected_size ? `Size ${mo.selected_size}` : ""].filter(Boolean).join(" · ")}
                                  </div>
                                </td>
                                <td style={{ fontSize: 12 }}>
                                  {mo.delivery_method === "delivery"
                                    ? `Delivery: ${mo.delivery_address || "Coordinate"}`
                                    : "Event Desk Pickup"}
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
                                  {mo.payment_status === "paid" ? (
                                    <button
                                      type="button"
                                      disabled={updatingMerchOrderRef === mo.reference}
                                      className={`btn btn-sm ${mo.fulfilled ? "btn-outline" : "btn-primary"}`}
                                      onClick={() =>
                                        handleToggleMerchOrderFulfilled(mo.reference, mo.fulfilled !== 1)
                                      }
                                    >
                                      {mo.fulfilled ? "Fulfilled (Undo)" : "Mark Fulfilled"}
                                    </button>
                                  ) : (
                                    <span style={{ fontSize: 12, color: "var(--nse-slate-light)" }}>
                                      Awaiting verify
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
                </div>
              )}

              {/* TAB 3: QR GATE CHECK-IN & GUESTLIST */}
              {tab === "checkin" && (
                <div className="split-grid">
                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 6 }}>Live QR Gate Scanner / Verifier</h2>
                    <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 14 }}>
                      Scan a guest&apos;s QR ticket with your camera or enter their <code className="mono">NSE-XXXX-XXXX</code> code to verify entry in real time.
                    </p>

                    <QrCameraScanner
                      onDetected={(decoded) => {
                        setScanCode(decoded);
                        handleVerifyGate(decoded);
                      }}
                    />

                    <div style={{ display: "flex", gap: 10 }}>
                      <input
                        className="input mono"
                        style={{ textTransform: "uppercase", fontWeight: 700 }}
                        value={scanCode}
                        onChange={(e) => setScanCode(e.target.value)}
                        placeholder="NSE-XXXX-XXXX"
                        id="gate-checkin-input"
                      />
                      <button
                        type="button"
                        disabled={checkingIn}
                        onClick={() => handleVerifyGate()}
                        className="btn btn-primary"
                        id="gate-checkin-btn"
                      >
                        {checkingIn ? "Checking..." : "Verify Gate"}
                      </button>
                    </div>

                    {scanResult && (
                      <div
                        style={{
                          marginTop: 14,
                          padding: "14px 16px",
                          borderRadius: 12,
                          background: !scanResult.ok
                            ? "var(--nse-danger-bg)"
                            : scanResult.already
                            ? "var(--nse-warning-bg)"
                            : "var(--nse-success-bg)",
                          color: !scanResult.ok
                            ? "var(--nse-danger)"
                            : scanResult.already
                            ? "var(--nse-warning)"
                            : "var(--nse-success)",
                          fontWeight: 700,
                          fontSize: 13,
                        }}
                      >
                        {scanResult.message}
                      </div>
                    )}
                  </div>

                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 14 }}>Attendee Guestlist</h2>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Code</th>
                            <th>Guest &amp; Event</th>
                            <th>Status</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data?.attendees.map((a) => (
                            <tr key={a.id}>
                              <td className="mono" style={{ fontWeight: 700 }}>
                                {a.ticket_code}
                              </td>
                              <td>
                                <strong>{a.holder_name}</strong>
                                <br />
                                <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                                  {a.event_title} · {a.tier_name}
                                </span>
                              </td>
                              <td>
                                {a.checked_in ? (
                                  <span className="badge badge-success">Checked In</span>
                                ) : (
                                  <span className="badge badge-blue">Valid Pass</span>
                                )}
                              </td>
                              <td>
                                {!a.checked_in && (
                                  <button
                                    type="button"
                                    className="btn btn-black btn-sm"
                                    onClick={() => {
                                      setScanCode(a.ticket_code);
                                      handleVerifyGate(a.ticket_code);
                                    }}
                                  >
                                    Check In
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: SETTLEMENT BANK & PAYOUT REQUESTS */}
              {tab === "payouts" && (
                <div className="split-grid">
                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 6 }}>Settlement Bank Account</h2>
                    <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 16 }}>
                      Enter any Nigerian commercial bank, digital bank, or MFB where Admin HQ will send your verified payouts.
                    </p>
                    <form onSubmit={handleSaveBank}>
                      <div className="form-group">
                        <label className="form-label">Bank Name (Any Bank / MFB)</label>
                        <input
                          className="input"
                          required
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                          placeholder="e.g. Kuda MFB, Moniepoint, OPay, GTBank, Access Bank"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">10-Digit NUBAN Account Number</label>
                        <input
                          className="input mono"
                          required
                          maxLength={10}
                          pattern="[0-9]{10}"
                          value={accountNumber}
                          onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                          placeholder="0123456789"
                        />
                      </div>
                      <button type="submit" disabled={savingBank} className="btn btn-black">
                        {savingBank ? "Saving..." : "Save Settlement Account"}
                      </button>
                    </form>
                  </div>

                  <div className="panel">
                    <h2 style={{ fontSize: 20, marginBottom: 6 }}>Request Payout</h2>
                    <div
                      style={{
                        display: "flex",
                        gap: 18,
                        flexWrap: "wrap",
                        fontSize: 13,
                        color: "var(--nse-slate)",
                        marginBottom: 16,
                      }}
                    >
                      <div>
                        Available Balance:{" "}
                        <strong className="mono" style={{ color: "var(--nse-blue)" }}>
                          {formatNaira(data?.kpis.availableBalanceNgn || 0)}
                        </strong>
                      </div>
                      {(data?.kpis.pendingPayoutsNgn || 0) > 0 && (
                        <div>
                          Pending Review:{" "}
                          <strong className="mono" style={{ color: "var(--nse-ink)" }}>
                            {formatNaira(data?.kpis.pendingPayoutsNgn || 0)}
                          </strong>
                        </div>
                      )}
                    </div>
                    <form onSubmit={handleRequestPayout} style={{ marginBottom: 22 }}>
                      <div style={{ display: "flex", gap: 10 }}>
                        <input
                          className="input mono"
                          type="number"
                          min={5000}
                          max={Math.max(0, data?.kpis.availableBalanceNgn || 0)}
                          required
                          disabled={(data?.kpis.availableBalanceNgn || 0) < 5000}
                          value={payoutAmount}
                          onChange={(e) => setPayoutAmount(e.target.value)}
                          placeholder={
                            (data?.kpis.availableBalanceNgn || 0) >= 5000
                              ? `Max ${data?.kpis.availableBalanceNgn}`
                              : "Min ₦5,000 balance required"
                          }
                        />
                        <button
                          type="submit"
                          disabled={
                            requestingPayout ||
                            (data?.kpis.availableBalanceNgn || 0) < 5000
                          }
                          className="btn btn-primary"
                        >
                          {requestingPayout ? "Submitting..." : "Request Payout"}
                        </button>
                      </div>
                      <p style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 8 }}>
                        Min withdrawal ₦5,000. Requested amounts are immediately reserved from your available balance until Admin approves or declines.
                      </p>
                    </form>

                    <h3 style={{ fontSize: 15, marginBottom: 10 }}>Payout History</h3>
                    {data?.payouts.length === 0 ? (
                      <div style={{ fontSize: 13, color: "var(--nse-slate)", padding: "12px 0" }}>
                        No payout requests yet.
                      </div>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Reference</th>
                              <th>Bank</th>
                              <th>Amount</th>
                              <th>Status</th>
                              <th>Date</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data?.payouts.map((p) => (
                              <tr key={p.id}>
                                <td className="mono" style={{ fontWeight: 700 }}>
                                  {p.reference}
                                </td>
                                <td>
                                  {p.bank_name} ({p.account_number.slice(-4)})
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
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <EventEditorModal
        slug={editingSlug}
        mode="organizer"
        onClose={() => setEditingSlug(null)}
        onSaved={(msg) => {
          setEditingSlug(null);
          pushToast(msg);
          loadDashboard();
        }}
      />

      <ChangePasswordModal
        open={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        onSuccess={(msg) => {
          setShowPasswordModal(false);
          pushToast(msg);
        }}
        title="Change Organizer Password"
      />
    </main>
  );
}
