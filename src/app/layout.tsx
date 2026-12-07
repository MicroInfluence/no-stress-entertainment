import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthContext";
import { Navbar } from "@/components/Navbar";
import { AuthModal } from "@/components/AuthModal";
import { WhatsAppConcierge } from "@/components/WhatsAppConcierge";
import { CookieBanner } from "@/components/CookieBanner";
import { Footer } from "@/components/Footer";
import { ScrollAnimator } from "@/components/ScrollAnimator";
import { resolvePortalFromHost } from "@/lib/subdomains";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  getSiteUrl,
} from "@/lib/site";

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

export async function generateMetadata(): Promise<Metadata> {
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") || headerStore.get("host") || "localhost:3000";
  const proto = headerStore.get("x-forwarded-proto");
  const portal = resolvePortalFromHost(host);
  const siteUrl = getSiteUrl(host, proto);

  if (portal === "organizer") {
    return {
      metadataBase: new URL(siteUrl),
      title: `Organizer Portal | ${SITE_NAME}`,
      description: "Dedicated event publishing, QR gate verification, and settlement portal for No Stress Entertainment organizers.",
      robots: { index: false, follow: false },
    };
  }

  if (portal === "admin") {
    return {
      metadataBase: new URL(siteUrl),
      title: `Admin Command Center | ${SITE_NAME}`,
      description: "Restricted HQ governance console for No Stress Entertainment.",
      robots: { index: false, follow: false },
    };
  }

  return {
    metadataBase: new URL(siteUrl),
    applicationName: SITE_NAME,
    title: {
      default: `${SITE_NAME} | ${SITE_TAGLINE}`,
      template: `%s | ${SITE_NAME}`,
    },
    description: SITE_DESCRIPTION,
    keywords: [
      "No Stress Entertainment",
      "NSE",
      "Nigeria parties",
      "Nigeria clubs",
      "club nights Nigeria",
      "Nigeria concerts",
      "Vickijazz Live 2.0",
      "Nigeria event tickets",
      "QR e-tickets",
      "VIP tables Nigeria",
    ],
    authors: [
      { name: SITE_NAME, url: siteUrl },
      { name: "MicroInfluence", url: "https://microinfluence.com.ng" },
    ],
    creator: "MicroInfluence",
    publisher: SITE_NAME,
    alternates: {
      canonical: "/",
    },
    manifest: "/manifest.webmanifest",
    openGraph: {
      type: "website",
      locale: "en_NG",
      url: siteUrl,
      siteName: SITE_NAME,
      title: `${SITE_NAME} | ${SITE_TAGLINE}`,
      description: SITE_DESCRIPTION,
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
      title: `${SITE_NAME} | ${SITE_TAGLINE}`,
      description: SITE_DESCRIPTION,
      images: ["/twitter-image"],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") || headerStore.get("host") || "localhost:3000";
  const proto = headerStore.get("x-forwarded-proto");
  const portal = resolvePortalFromHost(host);
  const siteUrl = getSiteUrl(host, proto);

  const jsonLd =
    portal === "public"
      ? {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": `${siteUrl}/#organization`,
              name: SITE_NAME,
              alternateName: "NSE",
              url: siteUrl,
              logo: `${siteUrl}/apple-icon`,
              email: "info@nostressentertainment.com",
              telephone: "+2348147357287",
              address: {
                "@type": "PostalAddress",
                addressLocality: "Nigeria",
                addressCountry: "NG",
              },
            },
            {
              "@type": "WebSite",
              "@id": `${siteUrl}/#website`,
              name: SITE_NAME,
              url: siteUrl,
              publisher: { "@id": `${siteUrl}/#organization` },
              potentialAction: {
                "@type": "SearchAction",
                target: `${siteUrl}/discover?q={search_term_string}`,
                "query-input": "required name=search_term_string",
              },
            },
          ],
        }
      : null;

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        {jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
        )}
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
              <CookieBanner />
            </>
          )}
        </AuthProvider>
      </body>
    </html>
  );
}
