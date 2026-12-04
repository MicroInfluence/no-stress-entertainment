"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Compass,
  Ticket,
  CalendarPlus,
  ShieldCheck,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import { useAuth } from "./AuthContext";

export function Navbar() {
  const pathname = usePathname();
  const { user, openAuthModal, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const links = [
    { href: "/", label: "Discover", icon: Compass },
    { href: "/account", label: "My Tickets", icon: Ticket },
    { href: "/organizer", label: "Organizers", icon: CalendarPlus },
    { href: "/admin", label: "Admin", icon: ShieldCheck },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" || pathname.startsWith("/events") : pathname.startsWith(href);

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link href="/" className="brand-lockup" id="nav-brand-logo">
          <div className="brand-mark">NS</div>
          <div>
            <span className="brand-text-main">No Stress Entertainment</span>
            <span className="brand-text-sub">Live Nights · Zero Stress</span>
          </div>
        </Link>

        <nav className="nav-links" aria-label="Primary Navigation">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                id={`nav-link-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                className={`nav-link ${isActive(item.href) ? "active" : ""}`}
              >
                <Icon size={15} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="nav-actions">
          {user ? (
            <>
              <Link href="/account" className="user-pill desktop-only" id="nav-user-pill">
                <span className="user-avatar">{user.name.charAt(0).toUpperCase()}</span>
                <span>{user.name.split(" ")[0]}</span>
                <span
                  style={{
                    fontSize: 10,
                    textTransform: "uppercase",
                    padding: "2px 6px",
                    borderRadius: 6,
                    background: "rgba(19, 91, 236, 0.35)",
                    color: "#bcd6ff",
                  }}
                >
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="btn btn-outline-dark btn-sm desktop-only"
                id="nav-logout-btn"
                title="Sign out"
              >
                <LogOut size={14} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className="btn btn-outline-dark btn-sm desktop-only"
                id="nav-signin-btn"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => openAuthModal("register")}
                className="btn btn-primary btn-sm desktop-only"
                id="nav-signup-btn"
              >
                Get Started
              </button>
            </>
          )}

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle Menu"
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <div className={`mobile-drawer ${mobileOpen ? "open" : ""}`}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${isActive(item.href) ? "active" : ""}`}
                onClick={() => setMobileOpen(false)}
              >
                <Icon size={16} />
                {item.label}
              </Link>
            );
          })}
          <div
            style={{
              paddingTop: 12,
              marginTop: 6,
              borderTop: "1px solid rgba(255,255,255,0.12)",
              display: "flex",
              gap: 10,
            }}
          >
            {user ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                }}
                className="btn btn-outline-dark btn-sm btn-full"
              >
                Sign Out ({user.name})
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    openAuthModal("login");
                    setMobileOpen(false);
                  }}
                  className="btn btn-outline-dark btn-sm btn-full"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openAuthModal("register");
                    setMobileOpen(false);
                  }}
                  className="btn btn-primary btn-sm btn-full"
                >
                  Create Account
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
