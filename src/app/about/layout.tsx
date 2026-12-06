import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "About & Contact",
  description:
    "Learn about No Stress Entertainment, how instant QR ticketing works, and reach our Lagos HQ concierge & FAQ help center.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: "About No Stress Entertainment & Concierge",
    description:
      "Learn about No Stress Entertainment, how instant QR ticketing works, and reach our Lagos HQ concierge & FAQ help center.",
    url: "/about",
  },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
