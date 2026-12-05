import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthContext";
import { Navbar } from "@/components/Navbar";
import { AuthModal } from "@/components/AuthModal";
import { WhatsAppConcierge } from "@/components/WhatsAppConcierge";
import { Footer } from "@/components/Footer";
import { ScrollAnimator } from "@/components/ScrollAnimator";
import { resolvePortalFromHost } from "@/lib/subdomains";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#070a12",
};

export const metadata: Metadata = {
  title: "No Stress Entertainment — Seamless Event Ticketing & Live Experiences",
  description:
    "Discover concerts, rooftop nights, stand-up comedy, and VIP galas across Nigeria. Book seamlessly and get instant scannable QR e-tickets.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headerStore = await headers();
  const host = headerStore.get("host") || "localhost:3000";
  const portal = resolvePortalFromHost(host);

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <ScrollAnimator />
        <AuthProvider initialPortal={portal} initialHost={host}>
          <div className="app-shell">
            <Navbar />
            {children}
            <Footer />
          </div>
          {portal === "public" && (
            <>
              <AuthModal />
              <WhatsAppConcierge />
            </>
          )}
        </AuthProvider>
      </body>
    </html>
  );
}
