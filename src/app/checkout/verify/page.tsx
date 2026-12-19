"use client";

import React, { useEffect, useState, useCallback, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { TicketItemData, TicketStubCard } from "@/components/TicketStubCard";
import { useAuth } from "@/components/AuthContext";
import { formatEventDate, formatNaira } from "@/lib/format";
import { BANK_TRANSFER_ACCOUNTS, BankTransferAccount } from "@/lib/bank-accounts";

interface OrderPayload {
  orderType?: "ticket" | "merch";
  order: {
    reference: string;
    buyer_name: string;
    buyer_email: string;
    buyer_phone?: string;
    quantity: number;
    unit_price_ngn?: number;
    service_fee_ngn?: number;
    total_ngn: number;
    payment_status: string;
    payment_channel: string;
    transfer_bank?: string;
    transfer_sender_name?: string;
    transfer_note?: string;
    transfer_receipt_url?: string;
    selected_variant?: string;
    selected_size?: string;
    delivery_method?: string;
    delivery_address?: string;
    pickup_code?: string;
    fulfilled?: number;
  };
  event: {
    title: string;
    slug: string;
    venue: string;
    city: string;
    event_date: string;
    doors_open: string;
  };
  tier: {
    name: string;
    price_ngn: number;
  };
  merch?: {
    id: number;
    slug: string;
    title: string;
    fulfillment_note: string;
    images: string[];
    variants: Array<{ name: string; image: string }>;
  } | null;
  tickets: TicketItemData[];
  bankAccounts?: BankTransferAccount[];
}

async function compressReceiptImage(file: File): Promise<File> {
  if (
    file.type === "application/pdf" ||
    file.size <= 750 * 1024 ||
    typeof window === "undefined"
  ) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1400;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const outName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
          resolve(new File([blob], outName, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.84
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

function VerifyContent() {
  const searchParams = useSearchParams();
  const { pushToast } = useAuth();
  const reference = searchParams.get("reference") || searchParams.get("trxref") || "";
  const channel = searchParams.get("channel") || "card";
  const mode = searchParams.get("mode") || "";

  const isBankTransferRef =
    mode === "bank_transfer" ||
    reference.toUpperCase().startsWith("NSE-BT-") ||
    reference.toUpperCase().startsWith("NSE-MR-");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<OrderPayload | null>(null);

  // Bank transfer confirmation form state
  const [selectedBank, setSelectedBank] = useState(BANK_TRANSFER_ACCOUNTS[0].bankName);
  const [senderName, setSenderName] = useState("");
  const [transferNote, setTransferNote] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string>("");
  const [submittingTransfer, setSubmittingTransfer] = useState(false);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);

  const loadTransferOrder = useCallback(
    async (silent = false) => {
      if (!reference) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `/api/orders/transfer?reference=${encodeURIComponent(reference)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not load checkout order.");
          return;
        }
        setResult(data);
        if (data.order?.transfer_bank) {
          setSelectedBank(data.order.transfer_bank);
        }
        setSenderName(
          (prev) => prev || data.order?.transfer_sender_name || data.order?.buyer_name || ""
        );
      } catch {
        setError("Network error loading order status.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [reference]
  );

  useEffect(() => {
    if (!reference) {
      setError("Missing payment reference.");
      setLoading(false);
      return;
    }

    if (isBankTransferRef) {
      loadTransferOrder(false);
      return;
    }

    async function verifyOrder() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/paystack/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference, channel }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not verify payment.");
          return;
        }
        setResult(data);
      } catch {
        setError("Network error verifying payment.");
      } finally {
        setLoading(false);
      }
    }
    verifyOrder();
  }, [reference, channel, isBankTransferRef, loadTransferOrder]);

  useEffect(() => {
    return () => {
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    };
  }, [receiptPreview]);

  function copyText(text: string, label: string) {
    navigator.clipboard?.writeText(text);
    pushToast(`${label} copied: ${text}`);
  }

  function handleReceiptPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(file);
    if (file.type.startsWith("image/")) {
      setReceiptPreview(URL.createObjectURL(file));
    } else {
      setReceiptPreview("");
    }
  }

  function clearReceipt() {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(null);
    setReceiptPreview("");
    if (receiptInputRef.current) receiptInputRef.current.value = "";
  }

  async function handleConfirmTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!reference) return;

    if (!receiptFile) {
      setError("Please upload your bank transfer receipt screenshot or PDF before submitting.");
      return;
    }

    setSubmittingTransfer(true);
    setError("");
    try {
      const preparedReceipt = await compressReceiptImage(receiptFile);
      const formData = new FormData();
      formData.append("reference", reference);
      formData.append("transfer_bank", selectedBank);
      formData.append("transfer_sender_name", senderName.trim());
      formData.append("transfer_note", transferNote.trim());
      formData.append("receipt", preparedReceipt);

      const res = await fetch("/api/orders/transfer", {
        method: "POST",
        body: formData,
      });
      const out = await res.json();
      if (!res.ok) {
        setError(out.error || "Could not submit transfer receipt.");
        return;
      }
      pushToast(out.message || "Transfer receipt submitted for Admin verification.");
      clearReceipt();
      await loadTransferOrder(true);
    } catch {
      setError("Network error submitting transfer confirmation.");
    } finally {
      setSubmittingTransfer(false);
    }
  }

  if (loading) {
    return (
      <main className="container" style={{ padding: "68px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 56 }}>
          <h1 style={{ fontSize: 26, marginBottom: 8 }}>
            {isBankTransferRef ? "Loading Bank Transfer Checkout..." : "Confirming Your Payment..."}
          </h1>
          <p style={{ color: "var(--nse-slate)" }}>
            Order reference <span className="mono">{reference}</span>.
          </p>
        </div>
      </main>
    );
  }

  if (error && !result) {
    return (
      <main className="container" style={{ padding: "68px 20px" }}>
        <div className="panel" style={{ textAlign: "center", padding: 56 }}>
          <h1 style={{ fontSize: 26, marginBottom: 8 }}>Checkout Issue</h1>
          <p style={{ color: "var(--nse-slate)", marginBottom: 20 }}>{error}</p>
          <Link href="/discover" className="btn btn-primary">
            Return to Events
          </Link>
        </div>
      </main>
    );
  }

  if (!result) return null;

  const accounts = result.bankAccounts || BANK_TRANSFER_ACCOUNTS;
  const status = result.order.payment_status;
  const isMerch = result.orderType === "merch" || reference.toUpperCase().startsWith("NSE-MR-");
  const merchOptionLabel = [
    result.order.selected_variant || "",
    result.order.selected_size ? `Size ${result.order.selected_size}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const merchImage =
    result.merch?.variants?.find((v) => v.name === result.order.selected_variant)?.image ||
    result.merch?.images?.[0] ||
    "";
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "2348147357287";
  const whatsappMsg = encodeURIComponent(
    `Hello No Stress Entertainment, I just sent a bank transfer of ${formatNaira(
      Number(result.order.total_ngn)
    )} to ${selectedBank} for ${
      isMerch
        ? `${result.merch?.title || result.tier.name}${merchOptionLabel ? ` (${merchOptionLabel})` : ""}`
        : result.event.title
    } (${result.order.quantity}x ${result.tier.name}). Order Reference: ${
      result.order.reference
    }. Sender Name: ${senderName || result.order.buyer_name}.`
  );

  // ==================== BANK TRANSFER CHECKOUT & VERIFICATION STATUS ====================
  if (status !== "paid") {
    const isAwaiting = status === "awaiting_verification";
    const isDeclined = status === "declined";
    const savedReceiptUrl = result.order.transfer_receipt_url || "";
    const savedReceiptIsPdf = savedReceiptUrl.toLowerCase().endsWith(".pdf");

    return (
      <main>
        <section className="portal-header">
          <div className="container">
            <span
              className={`badge ${
                isDeclined ? "badge-danger" : isAwaiting ? "badge-blue" : "badge-warning"
              }`}
            >
              {isDeclined
                ? "Transfer Declined"
                : isAwaiting
                ? "Awaiting Admin Verification"
                : "Bank Transfer Checkout"}
            </span>
            <h1 style={{ fontSize: "clamp(26px, 4vw, 40px)", color: "#fff", marginTop: 12 }}>
              {isAwaiting
                ? "Receipt Uploaded for Verification"
                : isMerch
                ? `Complete Transfer for ${result.merch?.title || result.tier.name}`
                : `Complete Transfer for ${result.event.title}`}
            </h1>
            <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, fontSize: 15 }}>
              Order Reference:{" "}
              <strong className="mono" style={{ color: "#6ba4ff" }}>
                {result.order.reference}
              </strong>{" "}
              · Total:{" "}
              <strong className="mono" style={{ color: "#fff" }}>
                {formatNaira(Number(result.order.total_ngn))}
              </strong>
            </p>
          </div>
        </section>

        <section className="section">
          <div className="container detail-layout">
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              {error && (
                <div
                  style={{
                    background: "var(--nse-danger-bg)",
                    color: "var(--nse-danger)",
                    padding: "12px 14px",
                    borderRadius: 12,
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {error}
                </div>
              )}

              {isDeclined && (
                <div
                  style={{
                    background: "var(--nse-danger-bg)",
                    color: "var(--nse-danger)",
                    padding: "14px 16px",
                    borderRadius: 14,
                    fontSize: 14,
                    lineHeight: 1.55,
                  }}
                >
                  <strong>Previous verification note:</strong>{" "}
                  {result.order.transfer_note ||
                    "Transfer could not be matched. Please re-upload a clear receipt or contact concierge."}
                </div>
              )}

              {isAwaiting ? (
                <div className="panel">
                  <div className="eyebrow">Step 2 of 2 · Verification in Progress</div>
                  <h2 style={{ fontSize: 24, marginBottom: 12 }}>
                    Receipt Received. No Need to Worry!
                  </h2>
                  <div
                    style={{
                      background: "rgba(19, 91, 236, 0.08)",
                      border: "1px solid rgba(19, 91, 236, 0.25)",
                      borderRadius: 14,
                      padding: "14px 16px",
                      fontSize: 14,
                      color: "var(--nse-ink)",
                      lineHeight: 1.65,
                      marginBottom: 16,
                    }}
                  >
                    <strong>Your transfer receipt is safely with our team.</strong> Once your payment into{" "}
                    <strong>{result.order.transfer_bank || selectedBank}</strong> is verified, you will immediately receive a confirmation email with{" "}
                    {isMerch ? "your merch pickup code" : "your QR gate pass(es)"} at{" "}
                    <strong>{result.order.buyer_email}</strong>. You can safely close this page or refresh below anytime.
                  </div>
                  <p style={{ fontSize: 13, color: "var(--nse-slate)", lineHeight: 1.65, marginBottom: 18 }}>
                    {isMerch
                      ? "Your confirmed merch order and pickup code will also unlock automatically on this link and inside "
                      : "Your serialized QR e-ticket(s) will also unlock automatically on this link and inside "}
                    <Link href="/account" style={{ color: "var(--nse-blue)", fontWeight: 700 }}>
                      My Tickets
                    </Link>{" "}
                    as soon as Admin approves the transfer.
                  </p>

                  <div
                    style={{
                      background: "var(--nse-alabaster)",
                      border: "1px solid var(--nse-border-light)",
                      borderRadius: 14,
                      padding: 16,
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: 12,
                      fontSize: 13,
                      marginBottom: 18,
                    }}
                  >
                    <div>
                      <div style={{ color: "var(--nse-slate-light)", fontSize: 11, fontWeight: 700, textTransform: "uppercase" }}>
                        Bank Paid To
                      </div>
                      <div style={{ fontWeight: 700, marginTop: 2 }}>
                        {result.order.transfer_bank || selectedBank}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: "var(--nse-slate-light)", fontSize: 11, fontWeight: 700, textTransform: "uppercase" }}>
                        Sender Name
                      </div>
                      <div style={{ fontWeight: 700, marginTop: 2 }}>
                        {result.order.transfer_sender_name || result.order.buyer_name}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: "var(--nse-slate-light)", fontSize: 11, fontWeight: 700, textTransform: "uppercase" }}>
                        Order Reference
                      </div>
                      <div className="mono" style={{ fontWeight: 700, marginTop: 2 }}>
                        {result.order.reference}
                      </div>
                    </div>
                  </div>

                  {savedReceiptUrl && (
                    <div
                      style={{
                        marginBottom: 20,
                        border: "1px solid var(--nse-border-light)",
                        borderRadius: 14,
                        padding: 12,
                        background: "#fff",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 8,
                        }}
                      >
                        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--nse-slate)" }}>
                          Uploaded Transfer Receipt
                        </span>
                        <a
                          href={savedReceiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline btn-sm"
                        >
                          Open Full Receipt
                        </a>
                      </div>
                      {savedReceiptIsPdf ? (
                        <div style={{ fontSize: 13, color: "var(--nse-slate)", padding: "8px 0" }}>
                          PDF receipt attached and awaiting Admin review.
                        </div>
                      ) : (
                        <div
                          style={{
                            height: 200,
                            borderRadius: 10,
                            overflow: "hidden",
                            background: "#070a12",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <img
                            src={savedReceiptUrl}
                            alt="Uploaded transfer receipt"
                            style={{ width: "100%", height: "100%", objectFit: "contain" }}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={refreshing}
                      onClick={() => loadTransferOrder(true)}
                      className="btn btn-primary"
                    >
                      {refreshing ? "Checking Status..." : "Refresh Verification Status"}
                    </button>
                    <a
                      href={`https://wa.me/${whatsappNumber}?text=${whatsappMsg}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-black"
                    >
                      Message Concierge on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => copyText(window.location.href, "Checkout Status Link")}
                      className="btn btn-outline"
                    >
                      Copy Status Link
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="panel">
                    <div className="eyebrow">Step 1 · Transfer Exact Amount</div>
                    <h2 style={{ fontSize: 22, marginBottom: 6 }}>
                      Transfer{" "}
                      <span className="mono" style={{ color: "var(--nse-blue)" }}>
                        {formatNaira(Number(result.order.total_ngn))}
                      </span>{" "}
                      to Either Official Account
                    </h2>
                    <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 16 }}>
                      Include your Order Reference{" "}
                      <strong className="mono">{result.order.reference}</strong> in your bank narration, then upload your transfer receipt below.
                    </p>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
                        gap: 14,
                        marginBottom: 16,
                      }}
                    >
                      {accounts.map((acct) => {
                        const active = selectedBank === acct.bankName;
                        return (
                          <div
                            key={acct.id}
                            onClick={() => setSelectedBank(acct.bankName)}
                            style={{
                              cursor: "pointer",
                              borderRadius: 16,
                              padding: 18,
                              border: active
                                ? "2px solid var(--nse-blue)"
                                : "1px solid var(--nse-border-light)",
                              background: active ? "rgba(19, 91, 236, 0.05)" : "#fff",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                marginBottom: 10,
                              }}
                            >
                              <span className="badge badge-blue">{acct.bankName}</span>
                              {active && (
                                <span style={{ fontSize: 11, fontWeight: 800, color: "var(--nse-blue)" }}>
                                  Selected
                                </span>
                              )}
                            </div>

                            <div style={{ fontSize: 11, color: "var(--nse-slate-light)", textTransform: "uppercase", fontWeight: 700 }}>
                              Account Number
                            </div>
                            <div
                              className="mono"
                              style={{ fontSize: 22, fontWeight: 800, letterSpacing: "0.04em", marginTop: 2 }}
                            >
                              {acct.accountNumber}
                            </div>

                            <div style={{ fontSize: 11, color: "var(--nse-slate-light)", textTransform: "uppercase", fontWeight: 700, marginTop: 10 }}>
                              Account Name
                            </div>
                            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
                              {acct.accountName}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBank(acct.bankName);
                                copyText(acct.accountNumber, `${acct.bankName} Account Number`);
                              }}
                              className="btn btn-outline btn-sm btn-full"
                              style={{ marginTop: 14 }}
                            >
                              Copy Account Number
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10,
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: "var(--nse-black)",
                        color: "#fff",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 11, color: "var(--nse-muted-dark)", textTransform: "uppercase", fontWeight: 700 }}>
                          Payment Narration / Reference
                        </div>
                        <div className="mono" style={{ fontSize: 16, fontWeight: 800, color: "#6ba4ff" }}>
                          {result.order.reference}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(result.order.reference, "Order Reference")}
                        className="btn btn-outline-dark btn-sm"
                      >
                        Copy Reference
                      </button>
                    </div>
                  </div>

                  <div className="panel">
                    <div className="eyebrow">Step 2 · Upload Transfer Receipt (Required)</div>
                    <h2 style={{ fontSize: 20, marginBottom: 14 }}>Confirm Your Bank Transfer</h2>
                    <form onSubmit={handleConfirmTransfer}>
                      <div className="form-row-2">
                        <div className="form-group">
                          <label className="form-label">Bank You Transferred To</label>
                          <select
                            className="select"
                            value={selectedBank}
                            onChange={(e) => setSelectedBank(e.target.value)}
                          >
                            {accounts.map((a) => (
                              <option key={a.id} value={a.bankName}>
                                {a.bankName} ({a.accountNumber})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group">
                          <label className="form-label">Sender Bank Account Name</label>
                          <input
                            className="input"
                            required
                            value={senderName}
                            onChange={(e) => setSenderName(e.target.value)}
                            placeholder="Exact name on sending bank account"
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label">Transfer Receipt Screenshot or PDF (Required)</label>
                        <div
                          style={{
                            border: "1px dashed var(--nse-border-light)",
                            borderRadius: 14,
                            padding: 16,
                            background: "var(--nse-alabaster)",
                            display: "flex",
                            flexDirection: "column",
                            gap: 12,
                          }}
                        >
                          {receiptPreview ? (
                            <div
                              style={{
                                height: 210,
                                borderRadius: 12,
                                overflow: "hidden",
                                background: "#070a12",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <img
                                src={receiptPreview}
                                alt="Selected transfer receipt preview"
                                style={{ width: "100%", height: "100%", objectFit: "contain" }}
                              />
                            </div>
                          ) : receiptFile ? (
                            <div
                              style={{
                                padding: "12px 14px",
                                borderRadius: 10,
                                background: "#fff",
                                border: "1px solid var(--nse-border-light)",
                                fontSize: 13,
                                fontWeight: 700,
                              }}
                            >
                              Attached Receipt: {receiptFile.name} ({Math.round(receiptFile.size / 1024)} KB)
                            </div>
                          ) : (
                            <div style={{ fontSize: 13, color: "var(--nse-slate)", textAlign: "center", padding: "14px 8px" }}>
                              Upload your bank transfer receipt screenshot (JPG, PNG, WebP) or PDF before submitting.
                            </div>
                          )}

                          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                            <input
                              ref={receiptInputRef}
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/avif,application/pdf"
                              onChange={handleReceiptPick}
                              style={{ display: "none" }}
                            />
                            <button
                              type="button"
                              onClick={() => receiptInputRef.current?.click()}
                              className="btn btn-black btn-sm"
                            >
                              {receiptFile ? "Change Receipt" : "Upload Transfer Receipt"}
                            </button>
                            {receiptFile && (
                              <button
                                type="button"
                                onClick={clearReceipt}
                                className="btn btn-outline btn-sm"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label">Transfer Reference / Note (Optional)</label>
                        <input
                          className="input"
                          value={transferNote}
                          onChange={(e) => setTransferNote(e.target.value)}
                          placeholder="Optional bank session ID or transfer timestamp"
                        />
                      </div>

                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button
                          type="submit"
                          disabled={submittingTransfer || !receiptFile}
                          className="btn btn-primary btn-lg"
                          style={{ flex: 1 }}
                        >
                          {submittingTransfer
                            ? "Uploading Receipt..."
                            : "Submit Receipt & Confirm Transfer"}
                        </button>
                        <a
                          href={`https://wa.me/${whatsappNumber}?text=${whatsappMsg}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline btn-lg"
                        >
                          WhatsApp Support
                        </a>
                      </div>
                    </form>
                  </div>
                </>
              )}
            </div>

            <aside className="checkout-card">
              <div className="eyebrow">{isMerch ? "Merch Order Summary" : "Order Summary"}</div>
              <h3 style={{ fontSize: 20, marginBottom: 4 }}>
                {isMerch ? result.merch?.title || result.tier.name : result.event.title}
              </h3>
              <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 16 }}>
                {isMerch
                  ? `For ${result.event.title} · ${result.event.venue}, ${result.event.city}`
                  : `${result.event.venue}, ${result.event.city} · ${formatEventDate(result.event.event_date)}`}
              </p>

              <div
                style={{
                  borderTop: "1px solid var(--nse-border-light)",
                  borderBottom: "1px solid var(--nse-border-light)",
                  padding: "14px 0",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  fontSize: 13,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ color: "var(--nse-slate)" }}>
                    {isMerch ? "Item" : "Ticket Tier"}
                  </span>
                  <strong style={{ textAlign: "right" }}>{result.tier.name}</strong>
                </div>
                {isMerch && merchOptionLabel && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ color: "var(--nse-slate)" }}>Color / Size</span>
                    <strong style={{ textAlign: "right" }}>{merchOptionLabel}</strong>
                  </div>
                )}
                {isMerch && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ color: "var(--nse-slate)" }}>Fulfillment</span>
                    <strong style={{ textAlign: "right" }}>
                      {result.order.delivery_method === "delivery"
                        ? "Delivery"
                        : "Event Desk Pickup"}
                    </strong>
                  </div>
                )}
                {isMerch && result.order.delivery_method === "delivery" && result.order.delivery_address && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ color: "var(--nse-slate)" }}>Address</span>
                    <strong style={{ textAlign: "right", maxWidth: 200 }}>{result.order.delivery_address}</strong>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--nse-slate)" }}>Quantity</span>
                  <strong className="mono">{result.order.quantity}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--nse-slate)" }}>{isMerch ? "Buyer" : "Attendee"}</span>
                  <strong>{result.order.buyer_name}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ color: "var(--nse-slate)" }}>Email</span>
                  <strong style={{ overflowWrap: "anywhere", textAlign: "right" }}>{result.order.buyer_email}</strong>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  marginTop: 16,
                }}
              >
                <span style={{ fontWeight: 700, fontSize: 14 }}>Amount to Transfer</span>
                <span className="mono" style={{ fontWeight: 800, fontSize: 24, color: "var(--nse-blue)" }}>
                  {formatNaira(Number(result.order.total_ngn))}
                </span>
              </div>
              <p style={{ fontSize: 12, color: "var(--nse-slate-light)", marginTop: 10, lineHeight: 1.5 }}>
                {isMerch
                  ? "Upload your transfer receipt to complete confirmation. Once Admin verifies it, your merch pickup code unlocks automatically."
                  : "Upload your transfer receipt to complete confirmation. Once Admin verifies it, your unique serialized QR ticket link unlocks automatically."}
              </p>
            </aside>
          </div>
        </section>
      </main>
    );
  }

  // ==================== PAID / CONFIRMED MERCH ORDER ====================
  if (isMerch) {
    return (
      <main>
        <section className="portal-header">
          <div className="container">
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }} className="badge badge-success">
              Merch Order Confirmed
            </div>
            <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", color: "#fff", marginTop: 12 }}>
              Your {result.merch?.title || result.tier.name} Is Reserved!
            </h1>
            <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, fontSize: 15 }}>
              Paid <strong style={{ color: "#fff" }}>{formatNaira(Number(result.order.total_ngn))}</strong>{" "}
              · Reference{" "}
              <span className="mono" style={{ color: "#6ba4ff" }}>
                {result.order.reference}
              </span>
            </p>

            <div className="no-print" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 20 }}>
              <Link href={`/merch?event=${encodeURIComponent(result.event.slug)}`} className="btn btn-primary">
                Back to Event Merch
              </Link>
              <Link href={`/events/${result.event.slug}`} className="btn btn-outline-dark">
                View Event Page
              </Link>
              <Link href="/account" className="btn btn-outline-dark">
                Open My Account
              </Link>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container" style={{ maxWidth: 820 }}>
            <div className="panel">
              <div
                style={{
                  background: "var(--nse-black)",
                  color: "#fff",
                  borderRadius: 16,
                  padding: "20px 22px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 14,
                  marginBottom: 20,
                }}
              >
                <div>
                  <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", color: "#8fb7ff", fontWeight: 700 }}>
                    Official Merch Pickup / Verification Code
                  </div>
                  <div className="mono" style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>
                    {result.order.pickup_code || result.order.reference}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-white btn-sm no-print"
                  onClick={() =>
                    copyText(result.order.pickup_code || result.order.reference, "Merch Pickup Code")
                  }
                >
                  Copy Pickup Code
                </button>
              </div>

              <div className="merch-callout-row" style={{ alignItems: "flex-start" }}>
                {merchImage && (
                  <img
                    src={merchImage}
                    alt={result.merch?.title || result.tier.name}
                    style={{
                      width: 120,
                      height: 120,
                      borderRadius: 14,
                      objectFit: "contain",
                      background: "#070a12",
                      border: "1px solid var(--nse-border-light)",
                      flexShrink: 0,
                    }}
                  />
                )}
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8, fontSize: 14 }}>
                  <h2 style={{ fontSize: 22 }}>{result.merch?.title || result.tier.name}</h2>
                  <div>
                    <strong>Quantity &amp; Option:</strong> {result.order.quantity}x
                    {merchOptionLabel ? ` (${merchOptionLabel})` : ""}
                  </div>
                  <div>
                    <strong>Connected Event:</strong> {result.event.title} ({formatEventDate(result.event.event_date)})
                  </div>
                  <div>
                    <strong>Fulfillment:</strong>{" "}
                    {result.order.delivery_method === "delivery"
                      ? `Delivery (${result.order.delivery_address || "Coordinate via WhatsApp"})`
                      : `Event Desk Pickup at ${result.event.venue}, ${result.event.city}`}
                  </div>
                  <div>
                    <strong>Status:</strong>{" "}
                    <span className={`badge ${result.order.fulfilled ? "badge-success" : "badge-blue"}`}>
                      {result.order.fulfilled ? "PICKED UP / DELIVERED" : "READY FOR PICKUP / DISPATCH"}
                    </span>
                  </div>
                </div>
              </div>

              {result.merch?.fulfillment_note && (
                <div
                  style={{
                    marginTop: 18,
                    padding: "12px 14px",
                    borderRadius: 12,
                    background: "var(--nse-ice)",
                    color: "var(--nse-blue-deep)",
                    fontSize: 13,
                    lineHeight: 1.55,
                  }}
                >
                  <strong>Collection / Delivery Note:</strong> {result.merch.fulfillment_note}
                </div>
              )}

              <div className="no-print" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}>
                <button type="button" onClick={() => window.print()} className="btn btn-black btn-sm">
                  Print Merch Receipt
                </button>
                <a
                  href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                    `Hello No Stress Entertainment, my merch order ${result.order.reference} (Pickup Code: ${result.order.pickup_code || "Pending"}) is confirmed for ${result.order.quantity}x ${result.merch?.title || result.tier.name} (${merchOptionLabel}).`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  Coordinate via WhatsApp
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  // ==================== PAID / FREE VERIFIED TICKETS ====================
  return (
    <main>
      <section className="portal-header">
        <div className="container">
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }} className="badge badge-success">
            {Number(result.order.total_ngn) === 0 ? "Free Entry Confirmed" : "Payment Verified"}
          </div>
          <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", color: "#fff", marginTop: 12 }}>
            You&apos;re Going to {result.event.title}!
          </h1>
          <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, fontSize: 15 }}>
            {Number(result.order.total_ngn) === 0 ? (
              <>
                <strong style={{ color: "#fff" }}>FREE ENTRY</strong> · Reference{" "}
              </>
            ) : (
              <>
                Paid <strong style={{ color: "#fff" }}>{formatNaira(Number(result.order.total_ngn))}</strong>{" "}
                via {result.order.payment_channel.replace(/_/g, " ").toUpperCase()} · Reference{" "}
              </>
            )}
            <span className="mono" style={{ color: "#6ba4ff" }}>
              {result.order.reference}
            </span>
          </p>

          <div className="no-print" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 20 }}>
            <Link href="/account" className="btn btn-primary">
              Open My Ticket Wallet
            </Link>
            <Link href="/discover" className="btn btn-outline-dark">
              Discover More Nights
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <h2 style={{ fontSize: 22 }}>
            Your Instant QR E-Ticket{result.tickets.length > 1 ? "s" : ""} ({result.tickets.length})
          </h2>
          {result.tickets.map((t) => (
            <TicketStubCard
              key={t.ticket_code}
              ticket={{
                ...t,
                event_title: result.event.title,
                event_slug: result.event.slug,
                venue: result.event.venue,
                city: result.event.city,
                event_date: result.event.event_date,
                doors_open: result.event.doors_open,
                tier_name: result.tier.name,
                price_ngn: result.tier.price_ngn,
                order_reference: result.order.reference,
              }}
            />
          ))}
        </div>
      </section>
    </main>
  );
}

export default function CheckoutVerifyPage() {
  return (
    <Suspense fallback={<div className="container" style={{ padding: 60 }}>Loading checkout...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
