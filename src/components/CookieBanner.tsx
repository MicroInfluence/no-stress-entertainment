"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

export const COOKIE_CONSENT_KEY = "nse_cookie_consent";
export type CookieConsentChoice = "all" | "essential";

export function readCookieConsent(): CookieConsentChoice | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (val === "all" || val === "essential") return val;
  } catch {
    // storage blocked
  }
  return null;
}

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const existing = readCookieConsent();
    if (!existing) {
      setVisible(true);
    }
    const handleOpen = () => setVisible(true);
    window.addEventListener("nse:open-cookie-banner", handleOpen);
    return () => window.removeEventListener("nse:open-cookie-banner", handleOpen);
  }, []);

  function saveChoice(choice: CookieConsentChoice) {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, choice);
      window.dispatchEvent(
        new CustomEvent("nse:cookie-consent-changed", { detail: { choice } })
      );
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-label="Cookie preferences"
      className="no-print"
      style={{
        position: "fixed",
        left: 16,
        bottom: 16,
        zIndex: 90,
        maxWidth: 420,
        width: "calc(100vw - 32px)",
        background: "rgba(7, 10, 18, 0.96)",
        color: "#ffffff",
        border: "1px solid rgba(143, 183, 255, 0.28)",
        borderRadius: 16,
        padding: "16px 18px",
        boxShadow: "0 18px 44px rgba(0, 0, 0, 0.42)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div
        style={{
          fontSize: 11,
          fontWeight: 800,
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          color: "#8fb7ff",
          marginBottom: 6,
        }}
      >
        Cookies &amp; Privacy
      </div>
      <p style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.55, marginBottom: 14 }}>
        No Stress Entertainment uses essential cookies for secure login and optional analytics to improve event discovery. Read our{" "}
        <Link
          href="/legal#cookies"
          style={{ color: "#8fb7ff", fontWeight: 700, textDecoration: "underline" }}
        >
          Cookie &amp; Privacy Policy
        </Link>
        .
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ flex: 1 }}
          onClick={() => saveChoice("all")}
        >
          Accept All
        </button>
        <button
          type="button"
          className="btn btn-outline-dark btn-sm"
          style={{ flex: 1 }}
          onClick={() => saveChoice("essential")}
        >
          Essential Only
        </button>
      </div>
    </aside>
  );
}

export function CookiePreferencesButton() {
  const [current, setCurrent] = useState<CookieConsentChoice | null>(null);

  useEffect(() => {
    setCurrent(readCookieConsent());
    const onChanged = () => setCurrent(readCookieConsent());
    window.addEventListener("nse:cookie-consent-changed", onChanged);
    return () => window.removeEventListener("nse:cookie-consent-changed", onChanged);
  }, []);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={() => window.dispatchEvent(new Event("nse:open-cookie-banner"))}
      >
        Update Cookie Preferences
      </button>
      <span style={{ fontSize: 12, color: "var(--nse-slate)" }}>
        Current choice:{" "}
        <strong>
          {current === "all"
            ? "All Cookies (Essential + Analytics)"
            : current === "essential"
            ? "Essential Only"
            : "Not set yet"}
        </strong>
      </span>
    </div>
  );
}
