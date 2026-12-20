export interface EventJsonLdInput {
  slug: string;
  title: string;
  description: string;
  venue: string;
  address: string;
  city: string;
  event_date: string;
  created_at?: string | null;
  cover_image: string;
  organizer_name: string;
  organization_name: string;
  min_price_ngn: number | null;
  remaining: number | null;
}

export function toIsoDate(raw: string | undefined | null): string | null {
  const s = String(raw || "").trim();
  if (!s) return null;
  const normalized =
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? `${s.replace(" ", "T")}Z` : s;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function resolveSeoAssetUrl(pathOrUrl: string, originUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base = originUrl.replace(/\/$/, "");
  const cleanPath = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${cleanPath}`;
}

/**
 * Builds Schema.org Event JSON-LD with startDate, endDate, performer, and offers.validFrom.
 * Returns null for COMING_SOON / non-date values so Google Search Console does not flag invalid dates.
 */
export function buildEventJsonLd(
  ev: EventJsonLdInput,
  originUrl: string,
  siteName = "No Stress Entertainment"
): Record<string, unknown> | null {
  const startDateIso = toIsoDate(ev.event_date);
  if (!startDateIso) return null;

  const endDateIso = new Date(
    new Date(startDateIso).getTime() + 6 * 60 * 60 * 1000
  ).toISOString();
  const validFromIso = toIsoDate(ev.created_at) || startDateIso;
  const eventUrl = resolveSeoAssetUrl(`/events/${ev.slug}`, originUrl);

  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: ev.title,
    description: ev.description,
    startDate: startDateIso,
    endDate: endDateIso,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: [resolveSeoAssetUrl(ev.cover_image || "/opengraph-image", originUrl)],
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
      name: ev.organization_name || ev.organizer_name || siteName,
      url: resolveSeoAssetUrl("/", originUrl),
    },
    performer: {
      "@type": "PerformingGroup",
      name: ev.title,
    },
    offers: {
      "@type": "Offer",
      url: eventUrl,
      price: ev.min_price_ngn ?? 0,
      priceCurrency: "NGN",
      validFrom: validFromIso,
      availability:
        ev.remaining !== null && ev.remaining <= 0
          ? "https://schema.org/SoldOut"
          : "https://schema.org/InStock",
    },
  };
}
