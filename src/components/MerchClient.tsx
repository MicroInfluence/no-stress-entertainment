"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthContext";
import { formatEventDate, formatNaira } from "@/lib/format";
import type { PublicMerchItem } from "@/lib/merch";

interface MerchEventFilter {
  id: number;
  slug: string;
  title: string;
  merch_count: number;
}

export function MerchClient({
  initialMerch,
  merchEvents,
  initialEventSlug = "",
}: {
  initialMerch: PublicMerchItem[];
  merchEvents: MerchEventFilter[];
  initialEventSlug?: string;
}) {
  const { user, pushToast } = useAuth();

  const [eventFilter, setEventFilter] = useState<string>(initialEventSlug);

  const visibleMerch = useMemo(() => {
    if (!eventFilter) return initialMerch;
    return initialMerch.filter((item) => item.event_slug === eventFilter);
  }, [initialMerch, eventFilter]);

  const [selectedMerchId, setSelectedMerchId] = useState<number>(
    () => (visibleMerch[0]?.id ?? initialMerch[0]?.id ?? 0)
  );

  // Track chosen variant and size per merch ID
  const [variantByItem, setVariantByItem] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    for (const item of initialMerch) {
      if (item.variants.length > 0) map[item.id] = item.variants[0].name;
    }
    return map;
  });

  const [sizeByItem, setSizeByItem] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    for (const item of initialMerch) {
      if (item.sizes.length > 0) {
        map[item.id] = item.sizes.includes("L") ? "L" : item.sizes[0];
      }
    }
    return map;
  });

  const [qty, setQty] = useState(1);
  const [deliveryMethod, setDeliveryMethod] = useState<"venue_pickup" | "delivery">("venue_pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setBuyerName((prev) => prev || user.name);
      setBuyerEmail((prev) => prev || user.email);
      setBuyerPhone((prev) => prev || user.phone || "");
    }
  }, [user]);

  useEffect(() => {
    if (visibleMerch.length > 0 && !visibleMerch.some((m) => m.id === selectedMerchId)) {
      setSelectedMerchId(visibleMerch[0].id);
      setQty(1);
    }
  }, [visibleMerch, selectedMerchId]);

  const selectedItem =
    visibleMerch.find((m) => m.id === selectedMerchId) || visibleMerch[0] || null;

  const activeVariantName = selectedItem
    ? variantByItem[selectedItem.id] || selectedItem.variants[0]?.name || ""
    : "";
  const activeSizeName = selectedItem
    ? sizeByItem[selectedItem.id] || selectedItem.sizes[0] || ""
    : "";
  const activeVariantImage = selectedItem
    ? selectedItem.variants.find((v) => v.name === activeVariantName)?.image ||
      selectedItem.images[0] ||
      ""
    : "";

  const maxOrderQty = selectedItem ? Math.min(10, Math.max(1, selectedItem.remaining)) : 1;
  const safeQty = Math.min(qty, maxOrderQty);
  const totalNgn = (selectedItem?.price_ngn || 0) * safeQty;

  function handleSelectMerch(item: PublicMerchItem) {
    setSelectedMerchId(item.id);
    setQty(1);
    if (typeof window !== "undefined" && window.innerWidth <= 1024) {
      const el = document.getElementById("merch-checkout-card");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function handleSubmitCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/merch/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merch_id: selectedItem.id,
          quantity: safeQty,
          selected_variant: activeVariantName,
          selected_size: activeSizeName,
          delivery_method: deliveryMethod,
          delivery_address: deliveryMethod === "delivery" ? deliveryAddress : "",
          buyer_name: buyerName,
          buyer_email: buyerEmail,
          buyer_phone: buyerPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || "Could not start merch checkout.", "error");
        return;
      }
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
        return;
      }
      pushToast("Could not open bank transfer page.", "error");
    } catch {
      pushToast("Network error starting merch checkout.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main>
      {/* Header Banner */}
      <section className="portal-header">
        <div className="container">
          <div className="eyebrow">Official Event Merch</div>
          <h1 style={{ fontSize: "clamp(30px, 4.4vw, 46px)", color: "#fff" }}>
            Wear the Night.
          </h1>
          <p style={{ color: "var(--nse-muted-dark)", marginTop: 10, maxWidth: 640, fontSize: 15 }}>
            Limited-edition apparel and drops linked directly to official No Stress Entertainment events. Order via instant bank transfer, pick up at the event merch desk, or coordinate delivery after confirmation.
          </p>

          {merchEvents.length > 0 && (
            <div className="vibe-pills" style={{ marginTop: 22 }}>
              <button
                type="button"
                className={`vibe-pill ${!eventFilter ? "active" : ""}`}
                onClick={() => setEventFilter("")}
              >
                All Event Merch
              </button>
              {merchEvents.map((ev) => (
                <button
                  key={ev.slug}
                  type="button"
                  className={`vibe-pill ${eventFilter === ev.slug ? "active" : ""}`}
                  onClick={() => setEventFilter(ev.slug)}
                >
                  {ev.title} ({ev.merch_count})
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container">
          {visibleMerch.length === 0 ? (
            <div className="panel" style={{ textAlign: "center", padding: 56 }}>
              <h2 style={{ fontSize: 22, marginBottom: 8 }}>No Merch Available Yet</h2>
              <p style={{ color: "var(--nse-slate)", marginBottom: 20 }}>
                {eventFilter
                  ? "This event does not have merch listed right now."
                  : "New event merch drops will appear here soon."}
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                {eventFilter && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setEventFilter("")}
                  >
                    Show All Merch
                  </button>
                )}
                <Link href="/discover" className="btn btn-primary">
                  Explore Upcoming Events
                </Link>
              </div>
            </div>
          ) : (
            <div className="detail-layout">
              {/* Left Column: Merch Catalog Cards */}
              <div style={{ display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
                {visibleMerch.map((item) => {
                  const isSelected = selectedItem?.id === item.id;
                  const itemVariantName =
                    variantByItem[item.id] || item.variants[0]?.name || "";
                  const itemVariantObj =
                    item.variants.find((v) => v.name === itemVariantName) || item.variants[0];
                  const mainImg = itemVariantObj?.image || item.images[0] || "";
                  const itemSize = sizeByItem[item.id] || item.sizes[0] || "";
                  const soldOut = item.remaining <= 0;

                  return (
                    <article
                      key={item.id}
                      className="panel"
                      style={{
                        border: isSelected
                          ? "2px solid var(--nse-blue)"
                          : "1px solid var(--nse-border-light)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 8,
                          marginBottom: 14,
                        }}
                      >
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                          {item.event_slug && (
                            <Link href={`/events/${item.event_slug}`} className="badge badge-blue">
                              {item.event_title}
                            </Link>
                          )}
                          <span className={`badge ${soldOut ? "badge-danger" : "badge-success"}`}>
                            {soldOut ? "Sold Out" : `${item.remaining} In Stock`}
                          </span>
                        </div>
                        <div className="mono" style={{ fontSize: 22, fontWeight: 800, color: "var(--nse-blue)" }}>
                          {item.price_ngn === 0 ? "FREE" : formatNaira(item.price_ngn)}
                        </div>
                      </div>

                      {/* Product Photo Stage */}
                      {mainImg && (
                        <div className="merch-stage">
                          <img src={mainImg} alt={`${item.title} (${itemVariantName})`} />
                          {itemVariantName && (
                            <span className="merch-stage-badge">{itemVariantName} Edition</span>
                          )}
                        </div>
                      )}

                      {/* Variant / Photo Thumbnail Strip */}
                      {item.variants.length > 1 && (
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
                          {item.variants.map((v) => {
                            const active = v.name === itemVariantName;
                            return (
                              <button
                                key={v.name}
                                type="button"
                                className={`merch-thumb-btn ${active ? "active" : ""}`}
                                onClick={() => {
                                  setVariantByItem((prev) => ({ ...prev, [item.id]: v.name }));
                                  setSelectedMerchId(item.id);
                                }}
                              >
                                <img src={v.image} alt={`${item.title} ${v.name}`} />
                                <span>{v.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div style={{ marginTop: 18 }}>
                        <h2 style={{ fontSize: 24 }}>{item.title}</h2>
                        {item.event_date && (
                          <div style={{ fontSize: 12, color: "var(--nse-slate-light)", marginTop: 4, fontWeight: 600 }}>
                            Connected Event: {item.event_title} · {formatEventDate(item.event_date)}
                            {item.event_venue ? ` · ${item.event_venue}` : ""}
                          </div>
                        )}
                        <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.7, marginTop: 10 }}>
                          {item.description}
                        </p>
                      </div>

                      {/* Color & Size Pickers */}
                      <div
                        style={{
                          marginTop: 18,
                          paddingTop: 16,
                          borderTop: "1px solid var(--nse-border-light)",
                          display: "flex",
                          flexDirection: "column",
                          gap: 14,
                        }}
                      >
                        {item.variants.length > 0 && (
                          <div>
                            <div className="form-label" style={{ marginBottom: 8 }}>
                              Color / Edition: <strong style={{ color: "var(--nse-ink)" }}>{itemVariantName}</strong>
                            </div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                              {item.variants.map((v) => {
                                const active = v.name === itemVariantName;
                                return (
                                  <button
                                    key={v.name}
                                    type="button"
                                    className={`size-pill ${active ? "active" : ""}`}
                                    onClick={() => {
                                      setVariantByItem((prev) => ({ ...prev, [item.id]: v.name }));
                                      setSelectedMerchId(item.id);
                                    }}
                                  >
                                    {v.name}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {item.sizes.length > 0 && (
                          <div>
                            <div className="form-label" style={{ marginBottom: 8 }}>
                              Select Size: <strong style={{ color: "var(--nse-ink)" }}>{itemSize}</strong>
                            </div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                              {item.sizes.map((s) => {
                                const active = s === itemSize;
                                return (
                                  <button
                                    key={s}
                                    type="button"
                                    className={`size-pill ${active ? "active" : ""}`}
                                    onClick={() => {
                                      setSizeByItem((prev) => ({ ...prev, [item.id]: s }));
                                      setSelectedMerchId(item.id);
                                    }}
                                  >
                                    {s}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {item.fulfillment_note && (
                        <div
                          style={{
                            marginTop: 16,
                            padding: "11px 14px",
                            borderRadius: 10,
                            background: "var(--nse-alabaster)",
                            border: "1px solid var(--nse-border-light)",
                            fontSize: 12,
                            color: "var(--nse-slate)",
                            lineHeight: 1.55,
                          }}
                        >
                          <strong style={{ color: "var(--nse-ink)" }}>Fulfillment:</strong>{" "}
                          {item.fulfillment_note}
                        </div>
                      )}

                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          flexWrap: "wrap",
                          marginTop: 18,
                          alignItems: "center",
                        }}
                      >
                        <button
                          type="button"
                          disabled={soldOut}
                          className={`btn ${isSelected ? "btn-primary" : "btn-black"}`}
                          onClick={() => handleSelectMerch(item)}
                        >
                          {soldOut
                            ? "Sold Out"
                            : isSelected
                            ? "Selected for Checkout"
                            : "Select to Order"}
                        </button>
                        {item.event_slug && (
                          <Link
                            href={`/events/${item.event_slug}`}
                            className="btn btn-outline btn-sm"
                          >
                            View Event Tickets
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Right Column: Sticky Bank Transfer Merch Checkout */}
              <aside className="checkout-card" id="merch-checkout-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 14 }}>
                  <h2 style={{ fontSize: 21 }}>Order Merch</h2>
                  <span className="badge badge-blue">Bank Transfer</span>
                </div>

                {selectedItem ? (
                  <form onSubmit={handleSubmitCheckout}>
                    <div
                      style={{
                        display: "flex",
                        gap: 12,
                        alignItems: "center",
                        padding: 12,
                        borderRadius: 12,
                        background: "var(--nse-alabaster)",
                        border: "1px solid var(--nse-border-light)",
                        marginBottom: 14,
                      }}
                    >
                      {activeVariantImage && (
                        <img
                          src={activeVariantImage}
                          alt={selectedItem.title}
                          style={{
                            width: 56,
                            height: 56,
                            objectFit: "contain",
                            borderRadius: 8,
                            background: "#070a12",
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: 14, lineHeight: 1.3 }}>
                          {selectedItem.title}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 2 }}>
                          {[activeVariantName, activeSizeName ? `Size ${activeSizeName}` : ""]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                        <div className="mono" style={{ fontSize: 13, fontWeight: 800, color: "var(--nse-blue)", marginTop: 2 }}>
                          {formatNaira(selectedItem.price_ngn)} each
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 14,
                        paddingBottom: 12,
                        borderBottom: "1px solid var(--nse-border-light)",
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: 14 }}>Quantity</span>
                      <div className="qty-stepper">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                        >
                          -
                        </button>
                        <span>{safeQty}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => setQty((prev) => Math.min(maxOrderQty, prev + 1))}
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Pickup or Delivery</label>
                      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 8 }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${deliveryMethod === "venue_pickup" ? "btn-black" : "btn-outline"}`}
                          onClick={() => setDeliveryMethod("venue_pickup")}
                        >
                          Event Desk Pickup
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${deliveryMethod === "delivery" ? "btn-black" : "btn-outline"}`}
                          onClick={() => setDeliveryMethod("delivery")}
                        >
                          Request Delivery
                        </button>
                      </div>
                    </div>

                    {deliveryMethod === "delivery" && (
                      <div className="form-group">
                        <label className="form-label">Delivery Address &amp; City</label>
                        <textarea
                          className="textarea"
                          rows={2}
                          required
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="Full street address, area, and city (our team will confirm dispatch fee after verification)"
                        />
                      </div>
                    )}

                    <div className="form-group">
                      <label className="form-label">Full Name</label>
                      <input
                        className="input"
                        required
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Your full name"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Email for Confirmation</label>
                      <input
                        className="input"
                        type="email"
                        required
                        value={buyerEmail}
                        onChange={(e) => setBuyerEmail(e.target.value)}
                        placeholder="you@example.com"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">WhatsApp / Phone Number (Required)</label>
                      <input
                        className="input"
                        type="tel"
                        required
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="0814 000 0000"
                      />
                    </div>

                    <div
                      style={{
                        background: "var(--nse-alabaster)",
                        borderRadius: 12,
                        padding: "12px 14px",
                        marginBottom: 16,
                        fontSize: 13,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <span style={{ color: "var(--nse-slate)" }}>
                          {safeQty}x {selectedItem.title}
                        </span>
                        <span className="mono" style={{ fontWeight: 600 }}>
                          {formatNaira(totalNgn)}
                        </span>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          paddingTop: 8,
                          borderTop: "1px solid var(--nse-border-light)",
                          fontWeight: 800,
                          fontSize: 16,
                        }}
                      >
                        <span>Total (NGN)</span>
                        <span className="mono" style={{ color: "var(--nse-blue)" }}>
                          {formatNaira(totalNgn)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || selectedItem.remaining <= 0}
                      className="btn btn-primary btn-full btn-lg"
                    >
                      {submitting
                        ? "Preparing Bank Transfer..."
                        : `Proceed to Bank Transfer (${formatNaira(totalNgn)})`}
                    </button>

                    <div
                      style={{
                        marginTop: 12,
                        textAlign: "center",
                        fontSize: 12,
                        color: "var(--nse-slate)",
                        lineHeight: 1.5,
                      }}
                    >
                      Bank Transfer Checkout · Verified Pickup Code
                      <div style={{ marginTop: 4, fontSize: 11 }}>
                        By ordering, you agree to our{" "}
                        <Link href="/legal#terms" style={{ color: "var(--nse-blue)", fontWeight: 700 }}>
                          Terms
                        </Link>{" "}
                        and{" "}
                        <Link href="/legal#privacy" style={{ color: "var(--nse-blue)", fontWeight: 700 }}>
                          Privacy Policy
                        </Link>
                        .
                      </div>
                    </div>
                  </form>
                ) : (
                  <p style={{ fontSize: 13, color: "var(--nse-slate)" }}>
                    Select a merch item to begin checkout.
                  </p>
                )}
              </aside>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
