import { getDb, toPlainArray } from "./db";
import type { EventCardItem } from "@/components/EventCard";

export interface HomeEventItem extends EventCardItem {
  doors_open: string;
  featured: number;
}

export async function getPublishedHomeEvents(): Promise<HomeEventItem[]> {
  const db = await getDb();

  const events = toPlainArray<Record<string, unknown>>(
    await db.all(
      `SELECT id, slug, title, tagline, vibe, city, venue, event_date, doors_open, cover_image, featured
       FROM events
       WHERE status = 'published'
       ORDER BY featured DESC, event_date ASC`
    )
  );

  if (events.length === 0) {
    return [];
  }

  const tiers = toPlainArray<Record<string, unknown>>(
    await db.all(
      "SELECT event_id, price_ngn, quantity_total, quantity_sold FROM ticket_tiers ORDER BY price_ngn ASC"
    )
  );

  return events.map((ev) => {
    const evId = Number(ev.id);
    const evTiers = tiers.filter((t) => Number(t.event_id) === evId);
    const minPrice =
      evTiers.length > 0 ? Math.min(...evTiers.map((t) => Number(t.price_ngn))) : 0;
    const totalCapacity = evTiers.reduce((acc, t) => acc + Number(t.quantity_total), 0);
    const totalSold = evTiers.reduce((acc, t) => acc + Number(t.quantity_sold), 0);

    return {
      id: evId,
      slug: String(ev.slug),
      title: String(ev.title),
      tagline: String(ev.tagline || ""),
      vibe: String(ev.vibe || ""),
      city: String(ev.city || ""),
      venue: String(ev.venue || ""),
      event_date: String(ev.event_date || ""),
      doors_open: String(ev.doors_open || ""),
      cover_image: String(ev.cover_image || ""),
      featured: Number(ev.featured || 0),
      min_price_ngn: minPrice,
      remaining_tickets: Math.max(0, totalCapacity - totalSold),
    };
  });
}
