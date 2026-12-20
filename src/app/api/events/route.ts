import { NextResponse } from "next/server";
import { getDb, toPlainArray } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { COMING_SOON_DATE, isComingSoonDate, slugify } from "@/lib/format";
import { sendAdminEventReviewAlertEmail } from "@/lib/email";
import { cleanSafeMediaUrl, cleanText } from "@/lib/sanitize";

export async function GET(req: Request) {
  try {
    const db = await getDb();
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const vibe = searchParams.get("vibe");
    const city = searchParams.get("city");
    const q = searchParams.get("q")?.trim().toLowerCase();
    const includeAll = searchParams.get("all") === "1" && user?.role === "admin";

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (!includeAll) {
      conditions.push("e.status = 'published'");
    }
    if (vibe && vibe !== "All") {
      conditions.push("e.vibe = ?");
      params.push(vibe);
    }
    if (city && city !== "All Cities") {
      conditions.push("e.city = ?");
      params.push(city);
    }
    if (q) {
      conditions.push(
        "(LOWER(e.title) LIKE ? OR LOWER(e.venue) LIKE ? OR LOWER(e.tagline) LIKE ? OR LOWER(e.city) LIKE ? OR LOWER(e.performers_json) LIKE ?)"
      );
      const pattern = `%${q}%`;
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const events = toPlainArray<Record<string, unknown>>(
      await db.all(
        `SELECT e.*, u.name as organizer_name, u.organization_name, u.verified as organizer_verified
         FROM events e
         JOIN users u ON u.id = e.organizer_id
         ${whereClause}
         ORDER BY e.featured DESC, e.event_date ASC`,
        ...params
      )
    );

    const tiers = toPlainArray<Record<string, unknown>>(
      await db.all("SELECT * FROM ticket_tiers ORDER BY price_ngn ASC")
    );

    const savedSet = new Set<number>();
    if (user) {
      const savedRows = toPlainArray<{ event_id: number }>(
        await db.all("SELECT event_id FROM saved_events WHERE user_id = ?", user.id)
      );
      savedRows.forEach((r) => savedSet.add(r.event_id));
    }

    const enriched = events.map((ev) => {
      const evTiers: Array<Record<string, unknown> & { perks: string[]; remaining: number }> = tiers
        .filter((t) => Number(t.event_id) === Number(ev.id))
        .map((t) => ({
          ...t,
          perks: safeParseJsonArray(t.perks_json),
          remaining: Math.max(0, Number(t.quantity_total) - Number(t.quantity_sold)),
        }));
      const minPrice = evTiers.length > 0 ? Math.min(...evTiers.map((t) => Number(t.price_ngn))) : 0;
      const totalCapacity = evTiers.reduce((acc, t) => acc + Number(t.quantity_total), 0);
      const totalSold = evTiers.reduce((acc, t) => acc + Number(t.quantity_sold), 0);

      return {
        ...ev,
        highlights: safeParseJsonArray(ev.highlights_json),
        performers: safeParseJsonArray(ev.performers_json),
        gallery_images: safeParseJsonArray(ev.gallery_images_json),
        tiers: evTiers,
        min_price_ngn: minPrice,
        total_capacity: totalCapacity,
        total_sold: totalSold,
        remaining_tickets: Math.max(0, totalCapacity - totalSold),
        saved: savedSet.has(Number(ev.id)),
      };
    });

    return NextResponse.json({ events: enriched });
  } catch (error) {
    console.error("GET /api/events error:", error);
    return NextResponse.json({ error: "Failed to load events." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json(
        { error: "Organizer or Admin account required to publish events." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const isComingSoon =
      Boolean(body.coming_soon) || isComingSoonDate(String(body.event_date || ""));
    const title = cleanText(body.title, 140);
    const tagline = cleanText(body.tagline, 220);
    const description = cleanText(body.description, 5000, { multiline: true });
    const vibe = cleanText(body.vibe || "Parties", 40);
    const city = cleanText(body.city || "Lagos", 60);
    const venue = isComingSoon ? "Coming Soon" : cleanText(body.venue, 140);
    const address = isComingSoon ? "Coming Soon" : cleanText(body.address, 240);
    const eventDateRaw = isComingSoon ? COMING_SOON_DATE : cleanText(body.event_date, 64);
    const doorsOpen = isComingSoon
      ? "Coming Soon"
      : cleanText(body.doors_open || "8:00 PM", 80);
    const coverImage = cleanSafeMediaUrl(body.cover_image);
    const galleryImages = sanitizeGalleryUrls(body.gallery_images, 8);
    const performers = sanitizeStringList(body.performers, 80, 12);
    const highlights = sanitizeStringList(body.highlights, 160, 10);
    const tiers = Array.isArray(body.tiers) ? body.tiers.slice(0, 10) : [];

    if (!title || !venue || !eventDateRaw || !description || !coverImage || tiers.length === 0) {
      return NextResponse.json(
        { error: "Title, venue, date, description, valid cover photo, and at least one ticket tier are required." },
        { status: 400 }
      );
    }

    let normalizedEventDate = COMING_SOON_DATE;
    if (!isComingSoon) {
      const parsed = new Date(eventDateRaw);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "Please provide a valid event date or toggle Coming Soon." },
          { status: 400 }
        );
      }
      normalizedEventDate = parsed.toISOString();
    }

    const db = await getDb();
    let slug = slugify(title) || `event-${Date.now()}`;
    const clash = await db.first("SELECT id FROM events WHERE slug = ?", slug);
    if (clash) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }

    // Every organizer-submitted event requires Admin review before publishing
    const initialStatus = user.role === "admin" ? "published" : "pending";

    const evRes = await db.run(
      `INSERT INTO events (slug, organizer_id, title, tagline, description, vibe, city, venue, address, event_date, doors_open, cover_image, gallery_images_json, performers_json, featured, status, highlights_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      slug,
      user.id,
      title,
      tagline || `Live at ${venue}, ${city}`,
      description,
      vibe,
      city,
      venue,
      address || `${venue}, ${city}`,
      normalizedEventDate,
      doorsOpen,
      coverImage,
      JSON.stringify(galleryImages),
      JSON.stringify(performers),
      initialStatus,
      JSON.stringify(highlights)
    );

    const eventId = Number(evRes.lastInsertRowid);

    for (const tier of tiers) {
      const tierName = String(tier.name || "Standard Pass").trim();
      const tierDesc = String(tier.description || "").trim();
      const price = Math.max(0, Math.round(Number(tier.price_ngn) || 0));
      const qty = Math.max(1, Math.round(Number(tier.quantity_total) || 50));
      const perks = Array.isArray(tier.perks)
        ? tier.perks.map((p: unknown) => String(p).trim()).filter(Boolean)
        : ["Instant QR Entry"];
      await db.run(
        `INSERT INTO ticket_tiers (event_id, name, description, price_ngn, quantity_total, quantity_sold, perks_json)
         VALUES (?, ?, ?, ?, ?, 0, ?)`,
        eventId,
        tierName,
        tierDesc,
        price,
        qty,
        JSON.stringify(perks)
      );
    }

    if (initialStatus === "pending") {
      await sendAdminEventReviewAlertEmail({
        kind: "new_event",
        eventTitle: title,
        organizerName: user.organization_name || user.name,
        organizerEmail: user.email,
        city,
        venue,
      });
    }

    return NextResponse.json({ ok: true, slug, eventId, status: initialStatus }, { status: 201 });
  } catch (error) {
    console.error("POST /api/events error:", error);
    return NextResponse.json({ error: "Could not create event." }, { status: 500 });
  }
}

function safeParseJsonArray(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function sanitizeStringList(raw: unknown, maxLen: number, maxItems: number): string[] {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
    ? raw.split(",")
    : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    const cleaned = cleanText(item, maxLen);
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      out.push(cleaned);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeGalleryUrls(raw: unknown, maxItems = 8): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const safe = cleanSafeMediaUrl(item);
    if (safe && !seen.has(safe)) {
      seen.add(safe);
      out.push(safe);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}
