import test from "node:test";
import assert from "node:assert/strict";
import { buildEventJsonLd, toIsoDate } from "../src/lib/seo.ts";

test("buildEventJsonLd emits startDate, endDate, performer, and offers.validFrom for scheduled event", () => {
  assert.equal(toIsoDate("2026-12-06 00:57:23"), "2026-12-06T00:57:23.000Z");

  const result = buildEventJsonLd(
    {
      slug: "vickijazz-live-2",
      title: "Vickijazz Live 2.0",
      description: "Live performance at Cherryl Lounge",
      venue: "Cherryl Lounge",
      address: "Cherryl Lounge, Nikton Road, Kpansia, Yenagoa, Bayelsa State",
      city: "Bayelsa",
      event_date: "2026-12-23T17:00:00.000Z",
      created_at: "2026-12-06 00:57:23",
      cover_image: "/images/event-vickijazz-live-2.jpg",
      organizer_name: "No Stress Entertainment",
      organization_name: "No Stress Entertainment Ltd",
      min_price_ngn: 5000,
      remaining: 79,
    },
    "https://nostressentertainment.com"
  );

  assert.ok(result);
  assert.equal(result["@type"], "Event");
  assert.equal(result.startDate, "2026-12-23T17:00:00.000Z");
  assert.equal(result.endDate, "2026-12-23T23:00:00.000Z");
  assert.deepEqual(result.performer, {
    "@type": "PerformingGroup",
    name: "Vickijazz Live 2.0",
  });
  assert.equal(result.offers.validFrom, "2026-12-06T00:57:23.000Z");
  assert.equal(result.offers.availability, "https://schema.org/InStock");
});

test("buildEventJsonLd marks sold-out event offers as SoldOut", () => {
  const result = buildEventJsonLd(
    {
      slug: "vickijazz-live-2",
      title: "Vickijazz Live 2.0",
      description: "Live performance",
      venue: "Cherryl Lounge",
      address: "Cherryl Lounge",
      city: "Bayelsa",
      event_date: "2026-12-23T17:00:00.000Z",
      created_at: "2026-12-06 00:57:23",
      cover_image: "/images/event-vickijazz-live-2.jpg",
      organizer_name: "NSE",
      organization_name: "NSE",
      min_price_ngn: 5000,
      remaining: 0,
    },
    "https://nostressentertainment.com"
  );

  assert.ok(result);
  assert.equal(result.offers.availability, "https://schema.org/SoldOut");
});

test("buildEventJsonLd returns null for COMING_SOON events", () => {
  const result = buildEventJsonLd(
    {
      slug: "prime-time-v2",
      title: "Prime Time V2",
      description: "Coming Soon",
      venue: "Coming Soon",
      address: "Coming Soon",
      city: "Lagos",
      event_date: "COMING_SOON",
      created_at: "2026-12-06 00:57:23",
      cover_image: "/images/event-prime-time-v2.jpg",
      organizer_name: "NSE",
      organization_name: "NSE",
      min_price_ngn: 0,
      remaining: 500,
    },
    "https://nostressentertainment.com"
  );

  assert.equal(result, null);
});
