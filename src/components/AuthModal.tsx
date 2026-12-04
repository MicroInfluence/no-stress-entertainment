"use client";

import React, { useState, useEffect } from "react";
import { X, Shield, Sparkles, UserCheck } from "lucide-react";
import { useAuth } from "./AuthContext";

export function AuthModal() {
  const { authModalOpen, authModalMode, closeAuthModal, refreshUser, demoLogin, pushToast } =
    useAuth();
  const [mode, setMode] = useState<"login" | "register">(authModalMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"user" | "organizer">("user");
  const [organizationName, setOrganizationName] = useState("");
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
          : { name, email, password, phone, role, organization_name: organizationName };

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
          ? `Welcome back, ${data.user.name}!`
          : `Account created — welcome to No Stress Entertainment, ${data.user.name}!`
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={closeAuthModal}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div
              style={{
                fontSize: 11,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "#6ba4ff",
                fontWeight: 700,
              }}
            >
              No Stress Account
            </div>
            <h3 style={{ fontSize: 20, marginTop: 2 }}>
              {mode === "login" ? "Sign in to your pass wallet" : "Create your free account"}
            </h3>
          </div>
          <button type="button" className="modal-close" onClick={closeAuthModal} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 18 }}>
            <button
              type="button"
              className={`btn btn-sm ${mode === "login" ? "btn-black" : "btn-outline"}`}
              onClick={() => setMode("login")}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === "register" ? "btn-black" : "btn-outline"}`}
              onClick={() => setMode("register")}
            >
              Create Account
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
              <>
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
                <div className="form-group">
                  <label className="form-label">Account Type</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${role === "user" ? "btn-primary" : "btn-outline"}`}
                      onClick={() => setRole("user")}
                    >
                      Event Visitor
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${role === "organizer" ? "btn-primary" : "btn-outline"}`}
                      onClick={() => setRole("organizer")}
                    >
                      Event Organizer
                    </button>
                  </div>
                </div>
                {role === "organizer" && (
                  <div className="form-group">
                    <label className="form-label">Brand / Promoter Name</label>
                    <input
                      className="input"
                      required
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder="e.g. PulseLagos Live"
                    />
                  </div>
                )}
              </>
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
                <label className="form-label">WhatsApp / Phone Number</label>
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
                placeholder="••••••••"
              />
            </div>

            <button type="submit" disabled={busy} className="btn btn-primary btn-full btn-lg">
              {busy
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : "Create Account & Continue"}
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
              One-Click Local Demo Accounts (Password: nostress123)
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => demoLogin("ada@nostress.ng")}
                id="demo-login-visitor"
              >
                <Sparkles size={13} />
                Visitor
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => demoLogin("organizer@nostress.ng")}
                id="demo-login-organizer"
              >
                <UserCheck size={13} />
                Organizer
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => demoLogin("admin@nostress.ng")}
                id="demo-login-admin"
              >
                <Shield size={13} />
                Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
