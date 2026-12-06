import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Discover Events & Parties",
  description:
    "Browse upcoming concerts, rooftop nights, stand-up comedy, beachfront sessions, and VIP galas across Lagos and Bayelsa.",
  alternates: {
    canonical: "/discover",
  },
  openGraph: {
    title: "Discover Events & Parties | No Stress Entertainment",
    description:
      "Browse upcoming concerts, rooftop nights, stand-up comedy, beachfront sessions, and VIP galas across Lagos and Bayelsa.",
    url: "/discover",
  },
};

export default function DiscoverLayout({ children }: { children: React.ReactNode }) {
  return children;
}
