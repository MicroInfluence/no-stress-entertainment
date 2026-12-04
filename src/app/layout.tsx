import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthContext";
import { Navbar } from "@/components/Navbar";
import { AuthModal } from "@/components/AuthModal";
import { WhatsAppConcierge } from "@/components/WhatsAppConcierge";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "No Stress Entertainment — Seamless Event Ticketing & Live Experiences",
  description:
    "Discover concerts, rooftop nights, stand-up comedy, and VIP galas across Nigeria. Pay seamlessly with Paystack and get instant scannable QR e-tickets.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthProvider>
          <Navbar />
          {children}
          <Footer />
          <AuthModal />
          <WhatsAppConcierge />
        </AuthProvider>
      </body>
    </html>
  );
}
