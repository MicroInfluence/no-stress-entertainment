import React from "react";
import Link from "next/link";
import { ShieldCheck, Mail, Phone, MapPin } from "lucide-react";

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="brand-lockup" style={{ marginBottom: 14 }}>
              <div className="brand-mark">NS</div>
              <div>
                <span className="brand-text-main">No Stress Entertainment</span>
                <span className="brand-text-sub">Lagos · Abuja · Port Harcourt</span>
              </div>
            </div>
            <p style={{ maxWidth: 320, lineHeight: 1.65 }}>
              Seamless ticketing, automated Paystack checkouts, and instant QR passes designed so
              your night stays unforgettable from click to curtain call.
            </p>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                marginTop: 16,
                padding: "7px 12px",
                borderRadius: 10,
                background: "rgba(19, 91, 236, 0.16)",
                border: "1px solid rgba(77, 142, 255, 0.3)",
                color: "#b7d3ff",
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              <ShieldCheck size={15} />
              Payments Automated by Paystack (NGN)
            </div>
          </div>

          <div>
            <h4>Portals</h4>
            <ul className="footer-links">
              <li><Link href="/">Discover Events</Link></li>
              <li><Link href="/account">My QR Ticket Wallet</Link></li>
              <li><Link href="/organizer">Organizer Studio</Link></li>
              <li><Link href="/admin">Admin Command Center</Link></li>
            </ul>
          </div>

          <div>
            <h4>Vibes</h4>
            <ul className="footer-links">
              <li><Link href="/?vibe=Live+Music">Live Music &amp; Festivals</Link></li>
              <li><Link href="/?vibe=Turn+Up">Rooftop &amp; Turn Up</Link></li>
              <li><Link href="/?vibe=Comedy">Stand-Up Comedy</Link></li>
              <li><Link href="/?vibe=Chill">Beach &amp; Acoustic Chill</Link></li>
              <li><Link href="/?vibe=VIP">VIP Galas &amp; Tables</Link></li>
            </ul>
          </div>

          <div>
            <h4>Direct Contact</h4>
            <ul className="footer-links">
              <li style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Mail size={14} /> hello@nostress.ng
              </li>
              <li style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Phone size={14} /> +234 809 111 2233
              </li>
              <li style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <MapPin size={14} /> Victoria Island, Lagos
              </li>
            </ul>
          </div>
        </div>

        <div
          style={{
            paddingTop: 22,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: 12,
            fontSize: 12,
          }}
        >
          <span>© {new Date().getFullYear()} No Stress Entertainment. All rights reserved.</span>
          <span>Built for zero-queue nights · Instant Paystack &amp; QR Verification</span>
        </div>
      </div>
    </footer>
  );
}
