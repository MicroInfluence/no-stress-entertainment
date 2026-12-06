import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "About & Contact",
  description:
    "Learn about No Stress Entertainment, how instant QR ticketing works, and reach our Nigeria concierge & FAQ help center.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: "About No Stress Entertainment & Concierge",
    description:
      "Learn about No Stress Entertainment, how instant QR ticketing works, and reach our Nigeria concierge & FAQ help center.",
    url: "/about",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "NSE | No Stress Entertainment",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "About No Stress Entertainment & Concierge",
    description:
      "Learn about No Stress Entertainment, how instant QR ticketing works, and reach our Nigeria concierge & FAQ help center.",
    images: ["/twitter-image"],
  },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
