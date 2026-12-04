"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Landmark, Smartphone, Lock, X, ShieldCheck } from "lucide-react";
import { formatNaira } from "@/lib/format";

export interface InitializedCheckout {
  mode: "live" | "sandbox";
  reference: string;
  accessCode: string;
  authorizationUrl: string;
  summary: {
    eventTitle: string;
    tierName: string;
    quantity: number;
    unitPriceNgn: number;
    serviceFeeNgn: number;
    totalNgn: number;
    buyerName: string;
    buyerEmail: string;
  };
}

export function PaystackCheckoutModal({
  checkout,
  onClose,
}: {
  checkout: InitializedCheckout | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [channel, setChannel] = useState<"card" | "bank_transfer" | "ussd">("card");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  if (!checkout) return null;

  async function handleConfirmPayment() {
    if (!checkout) return;
    setProcessing(true);
    setError("");
    try {
      const res = await fetch("/api/paystack/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: checkout.reference,
          channel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Payment verification could not be completed.");
        setProcessing(false);
        return;
      }
      router.push(`/checkout/verify?reference=${encodeURIComponent(checkout.reference)}&channel=${channel}`);
    } catch {
      setError("Network error while confirming payment.");
      setProcessing(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.09em",
                color: "#6ba4ff",
              }}
            >
              <Lock size={12} /> Paystack Automated Checkout
            </div>
            <h3 style={{ fontSize: 19, marginTop: 3 }}>{checkout.summary.eventTitle}</h3>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div
            style={{
              background: "var(--nse-alabaster)",
              border: "1px solid var(--nse-border-light)",
              borderRadius: 14,
              padding: "14px 16px",
              marginBottom: 18,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: 14 }}>
                {checkout.summary.quantity}× {checkout.summary.tierName}
              </div>
              <div style={{ fontSize: 12, color: "var(--nse-slate)" }}>
                {checkout.summary.buyerEmail} · Ref:{" "}
                <span className="mono">{checkout.reference}</span>
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 10, textTransform: "uppercase", color: "var(--nse-slate-light)", fontWeight: 700 }}>
                Pay NGN
              </div>
              <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: "var(--nse-blue)" }}>
                {formatNaira(checkout.summary.totalNgn)}
              </div>
            </div>
          </div>

          <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", color: "var(--nse-slate)", marginBottom: 8 }}>
            Choose Payment Method
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 16 }}>
            <button
              type="button"
              className={`btn btn-sm ${channel === "card" ? "btn-primary" : "btn-outline"}`}
              onClick={() => setChannel("card")}
            >
              <CreditCard size={14} /> Card
            </button>
            <button
              type="button"
              className={`btn btn-sm ${channel === "bank_transfer" ? "btn-primary" : "btn-outline"}`}
              onClick={() => setChannel("bank_transfer")}
            >
              <Landmark size={14} /> Transfer
            </button>
            <button
              type="button"
              className={`btn btn-sm ${channel === "ussd" ? "btn-primary" : "btn-outline"}`}
              onClick={() => setChannel("ussd")}
            >
              <Smartphone size={14} /> USSD
            </button>
          </div>

          {channel === "card" && (
            <div
              style={{
                padding: 14,
                borderRadius: 12,
                border: "1px solid var(--nse-border-light)",
                marginBottom: 16,
                background: "#fff",
              }}
            >
              <div className="form-group" style={{ marginBottom: 10 }}>
                <label className="form-label">Test Card (Paystack Sandbox Ready)</label>
                <input className="input mono" readOnly value="4084  0840  8408  4081" />
              </div>
              <div className="form-row-2">
                <div>
                  <label className="form-label">Expiry</label>
                  <input className="input mono" readOnly value="09 / 29" />
                </div>
                <div>
                  <label className="form-label">CVV</label>
                  <input className="input mono" readOnly value="408" />
                </div>
              </div>
            </div>
          )}

          {channel === "bank_transfer" && (
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                background: "var(--nse-ice)",
                marginBottom: 16,
                fontSize: 13,
              }}
            >
              <div style={{ fontWeight: 800, marginBottom: 4 }}>Paystack Titan Trust Virtual Account</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 800, color: "var(--nse-blue)" }}>
                9840 1129 04
              </div>
              <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 4 }}>
                Auto-confirms via Paystack webhook in seconds once transferred.
              </div>
            </div>
          )}

          {channel === "ussd" && (
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                background: "var(--nse-ice)",
                marginBottom: 16,
                fontSize: 13,
              }}
            >
              <div style={{ fontWeight: 800, marginBottom: 4 }}>Dial GTBank / Access USSD String</div>
              <div className="mono" style={{ fontSize: 17, fontWeight: 800, color: "var(--nse-blue)" }}>
                *737*000*9482#
              </div>
              <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 4 }}>
                Click confirm below once dialed on your phone.
              </div>
            </div>
          )}

          {error && (
            <div
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                background: "var(--nse-danger-bg)",
                color: "var(--nse-danger)",
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 14,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={processing}
            onClick={handleConfirmPayment}
            className="btn btn-primary btn-full btn-lg"
            id="paystack-confirm-pay-btn"
          >
            {processing
              ? "Verifying with Paystack & Minting QR..."
              : `Pay ${formatNaira(checkout.summary.totalNgn)} Now`}
          </button>

          <div
            style={{
              marginTop: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              fontSize: 12,
              color: "var(--nse-slate)",
            }}
          >
            <ShieldCheck size={14} color="var(--nse-blue)" />
            <span>256-bit Encrypted · Instant QR Ticket Minting</span>
          </div>
        </div>
      </div>
    </div>
  );
}
