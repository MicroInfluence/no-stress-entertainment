"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthContext";
import { buildPortalUrl, getPortalDisplayDomain } from "@/lib/subdomains";

export function Navbar() {
  const pathname = usePathname();
  const { portal, host, user, openAuthModal, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const publicSiteUrl = buildPortalUrl("public", host, "/");

  // Dedicated Organizer or Admin Subdomain Header
  if (portal === "organizer" || portal === "admin") {
    const portalSubtitle =
      portal === "organizer"
        ? `Organizer Portal · ${getPortalDisplayDomain("organizer", host)}`
        : `Admin Command Center · ${getPortalDisplayDomain("admin", host)}`;
    const portalShortLabel = portal === "organizer" ? "Organizer" : "Admin HQ";

    const matchesPortalRole =
      (portal === "organizer" && user?.role === "organizer") ||
      (portal === "admin" && user?.role === "admin");

    return (
      <header className="navbar">
        <div className="container navbar-inner">
          <Link href="/" className="brand-lockup" id="nav-brand-logo">
            <img
              src="/images/nse-logo.png"
              alt="No Stress Entertainment Ltd"
              className="brand-logo-img"
            />
            <span className="brand-portal-divider" aria-hidden="true" />
            <span className="brand-text-sub desktop-only" style={{ marginTop: 0 }}>
              {portalSubtitle}
            </span>
            <span className="portal-mobile-badge">{portalShortLabel}</span>
          </Link>

          <div className="nav-actions">
            <a href={publicSiteUrl} className="btn btn-outline-dark btn-sm desktop-only">
              Public Storefront
            </a>

            {matchesPortalRole && user && (
              <>
                <div className="user-pill desktop-only" id="nav-user-pill" style={{ cursor: "default" }}>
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
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="btn btn-outline-dark btn-sm desktop-only"
                  id="nav-logout-btn"
                >
                  Sign Out
                </button>
              </>
            )}

            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Toggle Portal Menu"
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              {mobileOpen ? "Close" : "Menu"}
            </button>
          </div>
        </div>

        <div className={`mobile-drawer ${mobileOpen ? "open" : ""}`}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div
              style={{
                fontSize: 12,
                color: "var(--nse-muted-dark)",
                overflowWrap: "anywhere",
              }}
            >
              {portalSubtitle}
            </div>

            {matchesPortalRole && user && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 12px",
                  borderRadius: 10,
                  background: "rgba(255, 255, 255, 0.06)",
                  border: "1px solid var(--nse-border-dark)",
                  fontSize: 13,
                  color: "#fff",
                }}
              >
                <span className="user-avatar">{user.name.charAt(0).toUpperCase()}</span>
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{user.name}</span>
              </div>
            )}

            <a
              href={publicSiteUrl}
              className="btn btn-outline-dark btn-full"
              onClick={() => setMobileOpen(false)}
            >
              Public Storefront
            </a>

            {matchesPortalRole && user && (
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                }}
                className="btn btn-outline-dark btn-full"
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      </header>
    );
  }

  // Main Public Storefront Navigation (Visitors Only: no Organizer or Admin links)
  const links = [
    { href: "/", label: "Home" },
    { href: "/discover", label: "Discover" },
    { href: "/merch", label: "Merch" },
    { href: "/about", label: "About" },
    { href: "/account", label: "My Tickets" },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/discover") return pathname.startsWith("/discover") || pathname.startsWith("/events");
    return pathname.startsWith(href);
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link href="/" className="brand-lockup" id="nav-brand-logo" aria-label="No Stress Entertainment Home">
          <img
            src="/images/nse-logo.png"
            alt="No Stress Entertainment Ltd"
            className="brand-logo-img"
          />
        </Link>

        <nav className="nav-links" aria-label="Primary Navigation">
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              id={`nav-link-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
              className={`nav-link ${isActive(item.href) ? "active" : ""}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="nav-actions">
          {user && user.role === "user" ? (
            <>
              <Link href="/account" className="user-pill desktop-only" id="nav-user-pill">
                <span className="user-avatar">{user.name.charAt(0).toUpperCase()}</span>
                <span>{user.name.split(" ")[0]}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="btn btn-outline-dark btn-sm desktop-only"
                id="nav-logout-btn"
                title="Sign out"
              >
                Sign Out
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
            {mobileOpen ? "Close" : "Menu"}
          </button>
        </div>
      </div>

      <div className={`mobile-drawer ${mobileOpen ? "open" : ""}`}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${isActive(item.href) ? "active" : ""}`}
              onClick={() => setMobileOpen(false)}
            >
              {item.label}
            </Link>
          ))}
            <div
              style={{
                paddingTop: 12,
                marginTop: 6,
                borderTop: "1px solid rgba(255,255,255,0.12)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {user && user.role === "user" ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="btn btn-outline-dark btn-full"
                >
                  Sign Out ({user.name})
                </button>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => {
                      openAuthModal("login");
                      setMobileOpen(false);
                    }}
                    className="btn btn-outline-dark btn-full"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openAuthModal("register");
                      setMobileOpen(false);
                    }}
                    className="btn btn-primary btn-full"
                  >
                    Get Started
                  </button>
                </div>
              )}
            </div>
        </div>
      </div>
    </header>
  );
}
