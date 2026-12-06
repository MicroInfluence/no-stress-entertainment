import type { Metadata } from "next";
import { headers } from "next/headers";
import React from "react";
import { getDb, toPlain } from "@/lib/db";
import { formatEventDate, formatNaira } from "@/lib/format";
import { SITE_NAME, getAbsoluteUrl } from "@/lib/site";

interface EventSeoRow {
  id: number;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  vibe: string;
  city: string;
  venue: string;
  address: string;
  event_date: string;
  cover_image: string;
  organizer_name: string;
  organization_name: string;
  min_price_ngn: number | null;
  remaining: number | null;
}

async function getEventForSeo(slug: string): Promise<EventSeoRow | null> {
  try {
    const db = await getDb();
    const row = await db.first<EventSeoRow>(
      `SELECT e.id, e.slug, e.title, e.tagline, e.description, e.vibe, e.city, e.venue, e.address,
              e.event_date, e.cover_image, u.name as organizer_name, u.organization_name,
              (SELECT MIN(price_ngn) FROM ticket_tiers WHERE event_id = e.id) as min_price_ngn,
              (SELECT SUM(quantity_total - quantity_sold) FROM ticket_tiers WHERE event_id = e.id) as remaining
       FROM events e
       JOIN users u ON u.id = e.organizer_id
       WHERE e.slug = ? AND e.status = 'published'`,
      slug
    );
    return row ? toPlain<EventSeoRow>(row) : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const ev = await getEventForSeo(slug);

  if (!ev) {
    return {
      title: "Event Not Found",
      robots: { index: false, follow: false },
    };
  }

  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") || headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto");

  const dateText = formatEventDate(ev.event_date);
  const priceLabel =
    ev.min_price_ngn === null || ev.min_price_ngn === 0
      ? "FREE Entry"
      : `From ${formatNaira(ev.min_price_ngn)}`;
  const title = `${ev.title} | ${dateText} (${ev.city})`;
  const description = `${priceLabel} · ${ev.tagline || ev.description}`.slice(0, 160);
  const canonicalPath = `/events/${ev.slug}`;
  const coverUrl = getAbsoluteUrl(ev.cover_image || "/opengraph-image", host, proto);

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url: getAbsoluteUrl(canonicalPath, host, proto),
      title,
      description,
      images: [
        {
          url: coverUrl,
          alt: `${ev.title} | ${SITE_NAME}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [coverUrl],
    },
  };
}

export default async function EventDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") || headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto");
  const { slug } = await params;
  const ev = await getEventForSeo(slug);

  const eventJsonLd = ev
    ? {
        "@context": "https://schema.org",
        "@type": "Event",
        name: ev.title,
        description: ev.description,
        startDate: ev.event_date,
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        image: [getAbsoluteUrl(ev.cover_image || "/opengraph-image", host, proto)],
        location: {
          "@type": "Place",
          name: ev.venue,
          address: {
            "@type": "PostalAddress",
            streetAddress: ev.address || ev.venue,
            addressLocality: ev.city,
            addressCountry: "NG",
          },
        },
        organizer: {
          "@type": "Organization",
          name: ev.organization_name || ev.organizer_name || SITE_NAME,
          url: getAbsoluteUrl("/", host, proto),
        },
        offers: {
          "@type": "Offer",
          url: getAbsoluteUrl(`/events/${ev.slug}`, host, proto),
          price: ev.min_price_ngn ?? 0,
          priceCurrency: "NGN",
          availability:
            ev.remaining !== null && ev.remaining <= 0
              ? "https://schema.org/SoldOut"
              : "https://schema.org/InStock",
        },
      }
    : null;

  return (
    <>
      {eventJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(eventJsonLd) }}
        />
      )}
      {children}
    </>
  );
}
