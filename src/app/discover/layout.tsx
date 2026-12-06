import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Discover Events & Parties",
  description:
    "Browse upcoming concerts, rooftop nights, stand-up comedy, beachfront sessions, and VIP galas across Nigeria.",
  alternates: {
    canonical: "/discover",
  },
  openGraph: {
    title: "Discover Events & Parties | No Stress Entertainment",
    description:
      "Browse upcoming concerts, rooftop nights, stand-up comedy, beachfront sessions, and VIP galas across Nigeria.",
    url: "/discover",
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
    title: "Discover Events & Parties | No Stress Entertainment",
    description:
      "Browse upcoming concerts, rooftop nights, stand-up comedy, beachfront sessions, and VIP galas across Nigeria.",
    images: ["/twitter-image"],
  },
};

export default function DiscoverLayout({ children }: { children: React.ReactNode }) {
  return children;
}
