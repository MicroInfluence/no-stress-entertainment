"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "./AuthContext";
import { PasswordInput } from "./PasswordInput";

export function AuthModal() {
  const { authModalOpen, authModalMode, closeAuthModal, refreshUser, pushToast } =
    useAuth();
  const [mode, setMode] = useState<"login" | "register" | "forgot">(authModalMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  useEffect(() => {
    setMode(authModalMode);
    setError("");
    setInfoMessage("");
  }, [authModalMode, authModalOpen]);

  if (!authModalOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInfoMessage("");
    try {
      if (mode === "forgot") {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not send reset link.");
          return;
        }
        setInfoMessage(data.message || "Reset link sent if an account matches that email.");
        return;
      }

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
          : `Account created. Welcome to No Stress Entertainment, ${data.user.name}.`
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
              <div>
                <img
                  src="/images/nse-logo.png"
                  alt="No Stress Entertainment Ltd"
                  className="brand-logo-img"
                />
                <span className="brand-text-sub" style={{ marginTop: 6 }}>Attendee Pass Wallet</span>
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

            {infoMessage && (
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
                {infoMessage}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {mode === "forgot" && (
                <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 14, lineHeight: 1.55 }}>
                  Enter your account email and we will send a one-time password reset link (valid for 20 minutes).
                </p>
              )}

              {mode === "register" && (
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input
                    className="input"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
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

              {mode !== "forgot" && (
                <div className="form-group">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>Password</label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setError("");
                          setInfoMessage("");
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
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                    />
                  </div>
                </div>
              )}

              <button type="submit" disabled={busy} className="btn btn-primary btn-full btn-lg">
                {busy
                  ? "Please wait..."
                  : mode === "forgot"
                  ? "Send Reset Link"
                  : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
              </button>

              {mode === "register" && (
                <p style={{ marginTop: 10, fontSize: 11, color: "var(--nse-slate)", textAlign: "center", lineHeight: 1.5 }}>
                  By creating an account, you agree to our{" "}
                  <Link
                    href="/legal#terms"
                    onClick={closeAuthModal}
                    style={{ color: "var(--nse-blue)", fontWeight: 700 }}
                  >
                    Terms
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/legal#privacy"
                    onClick={closeAuthModal}
                    style={{ color: "var(--nse-blue)", fontWeight: 700 }}
                  >
                    Privacy Policy
                  </Link>
                  .
                </p>
              )}

              {mode === "forgot" && (
                <div style={{ marginTop: 12, textAlign: "center" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError("");
                      setInfoMessage("");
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
                    Back to Sign In
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
