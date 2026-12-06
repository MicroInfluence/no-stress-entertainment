"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "./AuthContext";
import { buildPortalUrl, getPortalDisplayDomain } from "@/lib/subdomains";

export function Footer() {
  const { portal, host } = useAuth();

  if (portal === "organizer" || portal === "admin") {
    const publicSiteUrl = buildPortalUrl("public", host, "/");
    return (
      <footer className="footer" style={{ padding: "24px 0" }}>
        <div className="container footer-bottom" style={{ paddingTop: 0 }}>
          <span>
            © {new Date().getFullYear()} No Stress Entertainment ·{" "}
            {portal === "organizer"
              ? getPortalDisplayDomain("organizer", host)
              : getPortalDisplayDomain("admin", host)}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <a href={publicSiteUrl} style={{ color: "#ffffff", fontWeight: 600 }}>
              Public Storefront
            </a>
            <a
              href="https://microinfluence.com.ng"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-signature"
            >
              Designed by <strong>MicroInfluence</strong>
            </a>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div style={{ marginBottom: 14 }}>
              <img
                src="/images/nse-logo.png"
                alt="No Stress Entertainment Ltd"
                className="brand-logo-img-lg"
              />
              <span className="brand-text-sub" style={{ marginTop: 6 }}>Nigeria · Live Nights, Zero Stress</span>
            </div>
            <p style={{ maxWidth: 340, lineHeight: 1.65 }}>
              Curated concerts, rooftop nights, stand-up comedy, and VIP experiences with instant QR gate passes.
            </p>
          </div>

          <div>
            <h4>Pages</h4>
            <ul className="footer-links">
              <li><Link href="/">Home</Link></li>
              <li><Link href="/discover">Discover</Link></li>
              <li><Link href="/about">About</Link></li>
              <li><Link href="/account">My Tickets</Link></li>
            </ul>
          </div>

          <div>
            <h4>Contact &amp; Legal</h4>
            <ul className="footer-links">
              <li>hello@nostress.ng · +234 809 111 2233</li>
              <li>Nigeria</li>
              <li><Link href="/about#contact">Contact &amp; FAQ</Link></li>
              <li><Link href="/legal#terms">Terms, Privacy &amp; Refunds</Link></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} No Stress Entertainment. All rights reserved.</span>
          <a
            href="https://microinfluence.com.ng"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-signature"
          >
            Designed by <strong>MicroInfluence</strong>
          </a>
        </div>
      </div>
    </footer>
  );
}
