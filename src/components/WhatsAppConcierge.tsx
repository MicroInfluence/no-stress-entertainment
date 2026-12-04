"use client";

import React, { useState } from "react";
import { MessageCircle, X, Send, PhoneCall, ExternalLink } from "lucide-react";
import { useAuth } from "./AuthContext";

export function WhatsAppConcierge() {
  const { user, pushToast } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const whatsappNum = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "2348091112233";
  const waHref = `https://wa.me/${whatsappNum}?text=${encodeURIComponent(
    "Hi No Stress Entertainment! I need quick assistance with event tickets or VIP bookings."
  )}`;

  async function handleQuickSend(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name || user?.name || "Website Visitor",
          email: email || user?.email || "",
          channel: "whatsapp",
          subject: "Quick Concierge Inquiry",
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || "Please enter your email and message.", "error");
        return;
      }
      pushToast("Message sent to No Stress Concierge!");
      setMessage("");
      setOpen(false);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="concierge-fab no-print">
      {open && (
        <div className="concierge-panel">
          <div className="modal-header" style={{ padding: "14px 18px" }}>
            <div>
              <div style={{ fontSize: 11, color: "#6ba4ff", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                24/7 Concierge
              </div>
              <div style={{ fontWeight: 800, fontSize: 15 }}>No Stress Support Desk</div>
            </div>
            <button type="button" className="modal-close" onClick={() => setOpen(false)} aria-label="Close concierge">
              <X size={15} />
            </button>
          </div>
          <div style={{ padding: 16 }}>
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary btn-full btn-sm"
              style={{ marginBottom: 12 }}
            >
              <PhoneCall size={14} />
              Open WhatsApp Chat
              <ExternalLink size={13} />
            </a>
            <div style={{ fontSize: 12, color: "var(--nse-slate)", marginBottom: 10 }}>
              Or send a direct note straight to our Admin Inbox:
            </div>
            <form onSubmit={handleQuickSend}>
              {!user && (
                <>
                  <input
                    className="input"
                    style={{ marginBottom: 8, padding: "8px 11px", fontSize: 13 }}
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <input
                    className="input"
                    type="email"
                    style={{ marginBottom: 8, padding: "8px 11px", fontSize: 13 }}
                    placeholder="Your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </>
              )}
              <textarea
                className="textarea"
                rows={3}
                style={{ marginBottom: 10, padding: "8px 11px", fontSize: 13 }}
                placeholder="Ask about tickets, VIP tables, or hosting your event..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
              />
              <button type="submit" disabled={sending} className="btn btn-black btn-full btn-sm">
                <Send size={13} />
                {sending ? "Sending..." : "Send to Concierge"}
              </button>
            </form>
          </div>
        </div>
      )}

      <button
        type="button"
        className="concierge-trigger"
        id="concierge-fab-btn"
        onClick={() => setOpen((prev) => !prev)}
      >
        <MessageCircle size={18} />
        <span>Concierge &amp; WhatsApp</span>
      </button>
    </div>
  );
}
