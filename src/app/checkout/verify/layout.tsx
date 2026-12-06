import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Order Confirmation & QR Passes",
  robots: {
    index: false,
    follow: false,
  },
};

export default function CheckoutVerifyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
