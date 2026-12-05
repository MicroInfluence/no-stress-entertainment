"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { PortalKind } from "@/lib/subdomains";

export interface ClientUser {
  id: number;
  name: string;
  email: string;
  role: "user" | "organizer" | "admin";
  phone: string;
  organization_name: string;
  verified: number;
  paystack_subaccount_code?: string;
  bank_name?: string;
  account_number?: string;
}

interface ToastItem {
  id: number;
  text: string;
  type: "info" | "error";
}

interface AuthContextValue {
  portal: PortalKind;
  host: string;
  user: ClientUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  demoLogin: (email: string) => Promise<boolean>;
  authModalOpen: boolean;
  authModalMode: "login" | "register";
  openAuthModal: (mode?: "login" | "register") => void;
  closeAuthModal: () => void;
  pushToast: (text: string, type?: "info" | "error") => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialPortal = "public",
  initialHost = "localhost:3000",
}: {
  children: React.ReactNode;
  initialPortal?: PortalKind;
  initialHost?: string;
}) {
  const [user, setUser] = useState<ClientUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "register">("login");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((text: string, type: "info" | "error" = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      }
    } catch {
      // ignore network error on first paint
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    pushToast("Signed out safely.");
  }, [pushToast]);

  const demoLogin = useCallback(
    async (email: string) => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "nostress123" }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || "Could not sign in with demo account.", "error");
        return false;
      }
      setUser(data.user);
      setAuthModalOpen(false);
      pushToast(`Signed in as ${data.user.name} (${data.user.role.toUpperCase()})`);
      return true;
    },
    [pushToast]
  );

  const openAuthModal = useCallback((mode: "login" | "register" = "login") => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  return (
    <AuthContext.Provider
      value={{
        portal: initialPortal,
        host: initialHost,
        user,
        loading,
        refreshUser,
        logout,
        demoLogin,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        pushToast,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.type === "error" ? "error" : ""}`}>
              {t.text}
            </div>
          ))}
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
