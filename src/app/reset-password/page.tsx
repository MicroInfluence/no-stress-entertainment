"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PasswordInput } from "@/components/PasswordInput";
import { useAuth } from "@/components/AuthContext";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const { portal, openAuthModal } = useAuth();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [doneMessage, setDoneMessage] = useState("");

  const portalLabel =
    portal === "admin"
      ? "Admin Command Center"
      : portal === "organizer"
      ? "Organizer Portal"
      : "No Stress Entertainment";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Reset token is missing. Please open the full link from your email.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const out = await res.json();
      if (!res.ok) {
        setError(out.error || "Could not reset password.");
        return;
      }
      setDoneMessage(out.message || "Password reset successfully.");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setError("Network error while resetting password. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <section className="portal-header">
        <div className="container">
          <div className="eyebrow">Account Recovery · {portalLabel}</div>
          <h1 style={{ fontSize: "clamp(26px, 4vw, 38px)", color: "#fff" }}>
            Set a New Password
          </h1>
          <p style={{ color: "var(--nse-muted-dark)", marginTop: 8, maxWidth: 560 }}>
            Choose a strong new password (at least 8 characters) to regain access to your account.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="panel" style={{ maxWidth: 480, margin: "0 auto", padding: 34 }}>
            {doneMessage ? (
              <div>
                <span className="badge badge-success" style={{ marginBottom: 12 }}>
                  Password Updated
                </span>
                <h2 style={{ fontSize: 22, marginBottom: 8 }}>You Are Ready to Sign In</h2>
                <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.65, marginBottom: 20 }}>
                  {doneMessage}
                </p>
                {portal === "public" ? (
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => openAuthModal("login")}
                    >
                      Sign In Now
                    </button>
                    <Link href="/" className="btn btn-outline">
                      Back to Home
                    </Link>
                  </div>
                ) : (
                  <Link href="/" className="btn btn-primary btn-full">
                    Return to {portalLabel} Sign In
                  </Link>
                )}
              </div>
            ) : (
              <>
                <h2 style={{ fontSize: 22, marginBottom: 6 }}>Create New Password</h2>
                <p style={{ fontSize: 13, color: "var(--nse-slate)", marginBottom: 18 }}>
                  One-time reset links expire after 20 minutes.
                </p>

                {!token && (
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
                    Invalid reset link: missing token. Request a new password reset from the sign-in screen.
                  </div>
                )}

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
                  <div className="form-group">
                    <label className="form-label">New Password (min 8 characters)</label>
                    <PasswordInput
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new strong password"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Confirm New Password</label>
                    <PasswordInput
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !token}
                    className="btn btn-primary btn-full btn-lg"
                  >
                    {busy ? "Resetting Password..." : "Save New Password"}
                  </button>
                </form>

                <div style={{ marginTop: 16, textAlign: "center" }}>
                  <Link href="/" style={{ fontSize: 13, color: "var(--nse-blue)", fontWeight: 700 }}>
                    Back to Sign In
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="container" style={{ padding: "64px 20px" }}>
          <div className="panel" style={{ maxWidth: 480, margin: "0 auto", textAlign: "center", padding: 48 }}>
            Loading password recovery...
          </div>
        </main>
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
