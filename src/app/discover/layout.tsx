import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Discover Events & Parties",
  description:
    "Browse upcoming parties, club nights, concerts, live music shows, and VIP tables across Nigeria.",
  alternates: {
    canonical: "/discover",
  },
  openGraph: {
    title: "Discover Events & Parties | No Stress Entertainment",
    description:
      "Browse upcoming parties, club nights, concerts, live music shows, and VIP tables across Nigeria.",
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
      "Browse upcoming parties, club nights, concerts, live music shows, and VIP tables across Nigeria.",
    images: ["/twitter-image"],
  },
};

export default function DiscoverLayout({ children }: { children: React.ReactNode }) {
  return children;
}
