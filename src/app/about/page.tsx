"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthContext";
import { buildPortalUrl } from "@/lib/subdomains";

const FAQS = [
  {
    q: "How do I receive my ticket after payment?",
    a: "Immediately after payment is confirmed, your serialized QR pass (NSE-XXXX-XXXX) appears on screen and syncs to your My Tickets wallet. You can also print or save it as PDF.",
  },
  {
    q: "What if I bought tickets without creating an account?",
    a: "Visit the My Tickets page and use Guest Order Lookup with the email and order reference from checkout, or create a free account with that same email and all past orders link automatically.",
  },
  {
    q: "Can someone reuse a screenshot of my QR code?",
    a: "No. Every ticket serial locks on first valid scan at the organizer gate with a timestamp, flagging any duplicate attempt immediately.",
  },
  {
    q: "How do I reserve a VIP / Bottle Table or host an event?",
    a: "Book table tiers directly on any event page, or message our Concierge team here for custom group packages, sponsorships, or organizer onboarding.",
  },
];

export default function AboutPage() {
  const { host, user, pushToast } = useAuth();
  const organizerPortalUrl = buildPortalUrl("organizer", host, "/");
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "2348147357287";

  // Contact form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("VIP Table / Event Inquiry");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentNote, setSentNote] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSentNote("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name || user?.name || "",
          email: email || user?.email || "",
          phone: phone || user?.phone || "",
          channel: "web_form",
          subject,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || "Failed to send message.", "error");
        return;
      }
      setSentNote(data.message || "Message received by No Stress Concierge.");
      pushToast("Message sent to No Stress Concierge.");
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      {/* Hero Band */}
      <section className="portal-header" style={{ padding: "54px 0 56px" }}>
        <div className="container">
          <div className="eyebrow">About No Stress Entertainment</div>
          <h1 style={{ fontSize: "clamp(32px, 4.5vw, 50px)", color: "#fff", maxWidth: 760 }}>
            Curating Unforgettable Live Nights Without the Gate Chaos.
          </h1>
          <p style={{ color: "var(--nse-muted-dark)", marginTop: 14, maxWidth: 660, fontSize: 16, lineHeight: 1.65 }}>
            No Stress Entertainment is a Nigerian live-events firm and digital ticketing platform connecting guests to parties, club nights, concerts, live music showcases, and VIP tables across Nigeria.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
            <Link href="/discover" className="btn btn-primary btn-lg">
              Explore Upcoming Events
            </Link>
            <a href="#contact" className="btn btn-outline-dark btn-lg">
              Contact Our Team
            </a>
          </div>
        </div>
      </section>

      {/* Firm Pillars / Metrics */}
      <section className="section">
        <div className="container">
          <div className="kpi-grid" data-reveal="" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))" }}>
            <div className="kpi-card dark">
              <div className="kpi-label">Region</div>
              <div className="kpi-value">Nigeria</div>
              <div style={{ fontSize: 12, color: "#6ba4ff", marginTop: 6 }}>
                Currently booking in Lagos &amp; Bayelsa
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Ticket Delivery</div>
              <div className="kpi-value">Instant QR</div>
              <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 6 }}>
                Serialized passes synced to wallet
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Gate Protection</div>
              <div className="kpi-value">1-Scan Lock</div>
              <div style={{ fontSize: 12, color: "var(--nse-slate)", marginTop: 6 }}>
                Blocks duplicate &amp; screenshot reuse
              </div>
            </div>
          </div>

          {/* About the Entertainment Firm */}
          <div className="split-grid" style={{ marginTop: 12 }}>
            <div className="panel" data-reveal="">
              <span className="badge badge-blue" style={{ marginBottom: 12 }}>
                The Entertainment Firm
              </span>
              <h2 style={{ fontSize: 26, marginBottom: 12 }}>
                Built by Live-Event Producers for Nightlife Guests
              </h2>
              <p style={{ fontSize: 15, color: "var(--nse-slate)", lineHeight: 1.75, marginBottom: 14 }}>
                Great nights get ruined by slow queues, unverified resellers, confusing payment links, and disorganized gates. No Stress Entertainment started to fix the entire guest journey from the moment a lineup drops to the second you walk past velvet rope.
              </p>
              <p style={{ fontSize: 15, color: "var(--nse-slate)", lineHeight: 1.75 }}>
                We produce flagship showcases alongside Nigeria&apos;s top clubs, party collectives, and live venues. Every listing and update on our platform is reviewed by our HQ team so guests book with full confidence.
              </p>
            </div>

            <div className="panel panel-dark" data-reveal="" data-reveal-delay="1">
              <span className="badge badge-blue" style={{ marginBottom: 12 }}>
                What We Curate
              </span>
              <h2 style={{ fontSize: 26, color: "#fff", marginBottom: 14 }}>
                Five Signature Vibes, One Standard
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <strong style={{ color: "#fff", fontSize: 14 }}>Parties &amp; Shutdowns</strong>
                  <p style={{ fontSize: 13, color: "var(--nse-muted-dark)", marginTop: 2 }}>
                    High-energy weekend parties, DJ takeovers, and all-night dancefloors.
                  </p>
                </div>
                <div>
                  <strong style={{ color: "#fff", fontSize: 14 }}>Clubs &amp; Nightlife</strong>
                  <p style={{ fontSize: 13, color: "var(--nse-muted-dark)", marginTop: 2 }}>
                    Premier club nights, express door passes, and resident DJ lineups.
                  </p>
                </div>
                <div>
                  <strong style={{ color: "#fff", fontSize: 14 }}>Concerts &amp; Live Music</strong>
                  <p style={{ fontSize: 13, color: "var(--nse-muted-dark)", marginTop: 2 }}>
                    Headline concerts, Afrobeats stages, and full live-band performances.
                  </p>
                </div>
                <div>
                  <strong style={{ color: "#fff", fontSize: 14 }}>VIP Sections &amp; Bottle Tables</strong>
                  <p style={{ fontSize: 13, color: "var(--nse-muted-dark)", marginTop: 2 }}>
                    Private group tables, bottle packages, and concierge-hosted access.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How the Platform Works */}
      <section className="section section-white">
        <div className="container">
          <div className="section-header" data-reveal="">
            <div>
              <div className="eyebrow">How the Platform Works</div>
              <h2 className="section-title">From Discovery to Express Entry in 3 Steps</h2>
              <p className="section-sub">
                Every stage of ticketing, verification, and payout is automated end to end.
              </p>
            </div>
          </div>

          <div className="steps-grid">
            <div className="step-card" data-reveal="" data-reveal-delay="1">
              <div className="step-num">01</div>
              <h3 style={{ fontSize: 19, marginBottom: 8 }}>Discover &amp; Pick Your Tier</h3>
              <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.65 }}>
                Filter upcoming events on the Discover page by vibe, city, or price, or spin Vibe Roulette. Compare clear ticket tiers from General Entry to VIP Tables with live remaining inventory.
              </p>
            </div>

            <div className="step-card" data-reveal="" data-reveal-delay="2">
              <div className="step-num">02</div>
              <h3 style={{ fontSize: 19, marginBottom: 8 }}>Fast, Secure Checkout</h3>
              <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.65 }}>
                Check out in NGN using Card, Bank Transfer, or USSD with instant payment verification and immediate order confirmation.
              </p>
            </div>

            <div className="step-card" data-reveal="" data-reveal-delay="3">
              <div className="step-num">03</div>
              <h3 style={{ fontSize: 19, marginBottom: 8 }}>Flash Your QR Pass at the Gate</h3>
              <p style={{ fontSize: 14, color: "var(--nse-slate)", lineHeight: 1.65 }}>
                Each ticket gets a unique serialized code (<code className="mono">NSE-XXXX-XXXX</code>) and scannable QR pass stored in your My Tickets wallet. Gate staff verify it once in seconds, blocking duplicate screenshots and keeping queues moving.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Architecture & Partner CTA */}
      <section className="section section-dark">
        <div className="container split-grid">
          <div data-reveal="">
            <div className="eyebrow">For Event Organizers &amp; Venues</div>
            <h2 style={{ fontSize: 30, color: "#fff", marginBottom: 12 }}>
              Hosting a Party, Club Night, or Live Concert?
            </h2>
            <p style={{ fontSize: 15, color: "var(--nse-muted-dark)", lineHeight: 1.7, marginBottom: 20 }}>
              Organizers run on a dedicated isolated portal with multi-tier event publishing, real-time attendee guestlists, live QR gate verification, and automated payout settlements straight to your Nigerian bank account.
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <a href={organizerPortalUrl} className="btn btn-primary btn-lg">
                Open Dedicated Organizer Portal
              </a>
              <a href="#contact" className="btn btn-outline-dark btn-lg">
                Talk to Partnerships
              </a>
            </div>
          </div>

          <div className="panel panel-dark" data-reveal="" data-reveal-delay="1">
            <h3 style={{ fontSize: 19, color: "#fff", marginBottom: 14 }}>
              Why Guests &amp; Promoters Trust No Stress
            </h3>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 12, fontSize: 14, color: "var(--nse-muted-dark)" }}>
              <li>
                <strong style={{ color: "#fff" }}>Verified Partners Only:</strong> HQ reviews promoters before listings go live.
              </li>
              <li>
                <strong style={{ color: "#fff" }}>Instant Payment Reconciliation:</strong> Orders confirm automatically even if your network drops mid-checkout.
              </li>
              <li>
                <strong style={{ color: "#fff" }}>Account or Guest Recovery:</strong> Access passes in My Tickets or retrieve guest orders anytime using your email and order reference.
              </li>
              <li>
                <strong style={{ color: "#fff" }}>24/7 Concierge Support:</strong> Dedicated web desk and WhatsApp line for VIP tables and ticket help.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* ==================== CONTACT & HELP CENTER ==================== */}
      <section className="section" id="contact">
        <div className="container">
          <div className="section-header" data-reveal="">
            <div>
              <div className="eyebrow">24/7 Support &amp; VIP Desk</div>
              <h2 className="section-title">Contact &amp; Help Center</h2>
              <p className="section-sub">
                Need help with an order, VIP table reservation, or brand partnership? Reach our HQ concierge team directly or browse common answers below.
              </p>
            </div>
          </div>

          <div className="split-grid">
            <div className="panel" data-reveal="">
              <h3 style={{ fontSize: 22, marginBottom: 8 }}>Send a Direct Message</h3>
              <p style={{ fontSize: 14, color: "var(--nse-slate)", marginBottom: 18 }}>
                Messages route directly into our HQ Concierge Inbox for fast response.
              </p>

              <form onSubmit={handleContactSubmit}>
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input
                      className="input"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={user?.name || "Your full name"}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input
                      className="input"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={user?.email || "you@example.com"}
                    />
                  </div>
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Phone / WhatsApp</label>
                    <input
                      className="input"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+234 809 000 0000"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Topic</label>
                    <select
                      className="select"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                    >
                      <option value="VIP Table / Event Inquiry">VIP Table / Event Inquiry</option>
                      <option value="Ticket & Payment Support">Ticket &amp; Payment Support</option>
                      <option value="Organizer Onboarding">Organizer Onboarding</option>
                      <option value="Brand Sponsorship">Brand Sponsorship</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Message</label>
                  <textarea
                    className="textarea"
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share event name, ticket reference, or VIP table details..."
                  />
                </div>

                {sentNote && (
                  <div
                    style={{
                      marginBottom: 14,
                      padding: "10px 12px",
                      borderRadius: 10,
                      background: "var(--nse-success-bg)",
                      color: "var(--nse-success)",
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    {sentNote}
                  </div>
                )}

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button type="submit" disabled={busy} className="btn btn-primary" style={{ flex: 1 }}>
                    {busy ? "Sending..." : "Send to Concierge"}
                  </button>
                  <a
                    href={`https://wa.me/${whatsappNumber}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline"
                    style={{ flex: 1 }}
                  >
                    Chat on WhatsApp
                  </a>
                </div>
              </form>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div className="panel panel-dark" data-reveal="" data-reveal-delay="1">
                <div className="eyebrow">Direct Channels</div>
                <h3 style={{ fontSize: 22, color: "#fff", marginBottom: 14 }}>No Stress HQ</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 14, color: "var(--nse-muted-dark)" }}>
                  <div>
                    <strong style={{ color: "#fff" }}>Email:</strong>{" "}
                    <a href="mailto:info@nostressentertainment.com" style={{ color: "inherit" }}>
                      info@nostressentertainment.com
                    </a>
                  </div>
                  <div>
                    <strong style={{ color: "#fff" }}>Concierge Phone / WhatsApp:</strong>{" "}
                    <a
                      href={`https://wa.me/${whatsappNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "inherit" }}
                    >
                      +234 814 735 7287
                    </a>
                  </div>
                  <div>
                    <strong style={{ color: "#fff" }}>Region:</strong> Nigeria (Active bookings: Lagos &amp; Bayelsa)
                  </div>
                  <div>
                    <strong style={{ color: "#fff" }}>Hours:</strong> Daily 9:00 AM – 11:00 PM WAT (24/7 on event nights)
                  </div>
                </div>
              </div>

              <div data-reveal="" data-reveal-delay="2">
                <h3 style={{ fontSize: 20, marginBottom: 14 }}>No Stress FAQs</h3>
                <div className="faq-list">
                  {FAQS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={idx} className={`faq-item ${isOpen ? "open" : ""}`}>
                        <button
                          type="button"
                          className="faq-trigger"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                        >
                          <span>{item.q}</span>
                          <span className="faq-toggle-pill">{isOpen ? "Hide" : "Read"}</span>
                        </button>
                        {isOpen && <div className="faq-body">{item.a}</div>}
                      </div>
                    );
                  })}
                </div>
                <div style={{ marginTop: 14, fontSize: 13 }}>
                  <Link href="/legal#refunds" style={{ color: "var(--nse-blue)", fontWeight: 700 }}>
                    Read full Ticket Refund &amp; Terms Policy
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
