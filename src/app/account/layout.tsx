import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "My Tickets & QR Pass Wallet",
  description:
    "Sign in to access your No Stress Entertainment QR passes, order receipts, and saved events, or retrieve guest tickets.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}
