"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "./AuthContext";

export function AuthModal() {
  const { authModalOpen, authModalMode, closeAuthModal, refreshUser, demoLogin, pushToast } =
    useAuth();
  const [mode, setMode] = useState<"login" | "register">(authModalMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMode(authModalMode);
    setError("");
  }, [authModalMode, authModalOpen]);

  if (!authModalOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, phone, role: "user" };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      await refreshUser();
      closeAuthModal();
      pushToast(
        mode === "login"
          ? `Welcome back, ${data.user.name}.`
          : `Account created — welcome to No Stress Entertainment, ${data.user.name}.`
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={closeAuthModal}>
      <div
        className="modal-card modal-card-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="auth-split">
          {/* Left Atmospheric Visual Panel */}
          <div className="auth-split-visual">
            <div className="auth-split-visual-bg" />
            <div className="auth-split-visual-scrim" />
            <div className="auth-split-visual-content">
              <div className="brand-lockup">
                <div className="brand-mark">NSE</div>
                <div>
                  <span className="brand-text-main">No Stress</span>
                  <span className="brand-text-sub">Attendee Pass Wallet</span>
                </div>
              </div>

              <div>
                <h2 style={{ fontSize: 30, color: "#fff", marginBottom: 10 }}>
                  {mode === "login" ? "Hello, Friend." : "Welcome Back."}
                </h2>
                <p style={{ fontSize: 14, color: "#cbd7ec", lineHeight: 1.65 }}>
                  {mode === "login"
                    ? "Create a free account to sync QR passes, track order receipts, and bookmark upcoming nights."
                    : "Already have a No Stress wallet? Sign in with your email to access all your QR e-tickets."}
                </p>
              </div>

              <div>
                <button
                  type="button"
                  className="btn btn-outline-dark btn-full"
                  onClick={() => {
                    setMode(mode === "login" ? "register" : "login");
                    setError("");
                  }}
                >
                  {mode === "login" ? "Create Free Account" : "Sign In Instead"}
                </button>
              </div>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="auth-split-form">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 12,
                marginBottom: 18,
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 11,
                    textTransform: "uppercase",
                    letterSpacing: "0.09em",
                    color: "var(--nse-blue)",
                    fontWeight: 800,
                  }}
                >
                  {mode === "login" ? "Member Sign In" : "New Attendee"}
                </div>
                <h3 style={{ fontSize: 22, marginTop: 3 }}>
                  {mode === "login" ? "Sign In to No Stress" : "Create Account"}
                </h3>
              </div>
              <button
                type="button"
                className="modal-close-light"
                onClick={closeAuthModal}
                aria-label="Close"
              >
                Close
              </button>
            </div>

            {error && (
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
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {mode === "register" && (
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input
                    className="input"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Adaeze Okafor"
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  className="input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              {mode === "register" && (
                <div className="form-group">
                  <label className="form-label">WhatsApp / Phone (Optional)</label>
                  <input
                    className="input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+234 809 000 0000"
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  className="input"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                />
              </div>

              <button type="submit" disabled={busy} className="btn btn-primary btn-full btn-lg">
                {busy
                  ? "Please wait..."
                  : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
              </button>
            </form>

            <div
              style={{
                marginTop: 18,
                paddingTop: 16,
                borderTop: "1px solid var(--nse-border-light)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "var(--nse-slate)",
                }}
              >
                Local Demo Attendee (Password: nostress123)
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm btn-full"
                onClick={() => demoLogin("ada@nostress.ng")}
                id="demo-login-visitor"
              >
                Sign In as Demo Attendee (Adaeze)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
