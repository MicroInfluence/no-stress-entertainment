import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, toPlain } from "@/lib/db";
import { slugify } from "@/lib/format";
import { getPublishedMerch, getPublishedMerchEvents, parseMerchRow } from "@/lib/merch";
import { cleanSafeMediaUrl, cleanText } from "@/lib/sanitize";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const eventSlug = cleanText(searchParams.get("event"), 100);
    const [merch, events] = await Promise.all([
      getPublishedMerch(eventSlug || undefined),
      getPublishedMerchEvents(),
    ]);
    return NextResponse.json({ merch, events });
  } catch (error) {
    console.error("GET /api/merch error:", error);
    return NextResponse.json({ error: "Failed to load merch items." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json(
        { error: "Organizer or Admin privileges required to publish merch." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const eventId = Number(body.event_id);
    const title = cleanText(body.title, 140);
    const description = cleanText(body.description, 2500, { multiline: true });
    const priceNgn = Math.max(0, Math.round(Number(body.price_ngn) || 0));
    const stockTotal = Math.min(10000, Math.max(1, Math.round(Number(body.stock_total) || 50)));
    const fulfillmentNote =
      cleanText(body.fulfillment_note, 300) ||
      "Free pickup at the event merch desk or coordinate delivery via WhatsApp after payment verification.";

    const rawSizes = Array.isArray(body.sizes)
      ? body.sizes
      : String(body.sizes || "S,M,L,XL,XXL").split(",");
    const sizes = rawSizes
      .map((s: unknown) => cleanText(s, 20))
      .filter(Boolean)
      .slice(0, 10);

    const rawVariants = Array.isArray(body.variants) ? body.variants : [];
    const variants = rawVariants
      .map((v: Record<string, unknown>) => ({
        name: cleanText(v?.name, 40),
        image: cleanSafeMediaUrl(v?.image),
      }))
      .filter((v: { name: string; image: string }) => Boolean(v.name && v.image))
      .slice(0, 10);

    if (!eventId || !title) {
      return NextResponse.json(
        { error: "Connected event and merch title are required." },
        { status: 400 }
      );
    }

    if (variants.length === 0) {
      return NextResponse.json(
        { error: "Please upload at least one product photo and variant/color name." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const evRow = await db.first<{ id: number; organizer_id: number; title: string; slug: string }>(
      "SELECT id, organizer_id, title, slug FROM events WHERE id = ?",
      eventId
    );
    if (!evRow) {
      return NextResponse.json({ error: "Connected event not found." }, { status: 404 });
    }
    const ev = toPlain<{ id: number; organizer_id: number; title: string; slug: string }>(evRow);

    if (user.role !== "admin" && Number(ev.organizer_id) !== user.id) {
      return NextResponse.json(
        { error: "You can only connect merch to events owned by your organizer account." },
        { status: 403 }
      );
    }

    const baseSlug = slugify(title) || `merch-${Date.now()}`;
    const existingSlug = await db.first("SELECT id FROM merch_items WHERE slug = ?", baseSlug);
    const slug = existingSlug
      ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`
      : baseSlug;

    const images = Array.from(new Set(variants.map((v: { image: string }) => v.image)));
    const status = user.role === "admin" || user.verified === 1 ? "published" : "pending";

    const res = await db.run(
      `INSERT INTO merch_items (slug, event_id, organizer_id, title, description, price_ngn, stock_total, stock_sold, sizes_json, variants_json, images_json, fulfillment_note, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
      slug,
      ev.id,
      Number(ev.organizer_id),
      title,
      description,
      priceNgn,
      stockTotal,
      JSON.stringify(sizes.length > 0 ? sizes : ["One Size"]),
      JSON.stringify(variants),
      JSON.stringify(images),
      fulfillmentNote,
      status
    );

    const createdRow = await db.first<Record<string, unknown>>(
      `SELECT m.*, e.title as event_title, e.slug as event_slug
       FROM merch_items m
       JOIN events e ON e.id = m.event_id
       WHERE m.id = ?`,
      res.lastInsertRowid
    );

    return NextResponse.json(
      {
        ok: true,
        merch: createdRow ? parseMerchRow(createdRow) : null,
        message:
          status === "published"
            ? `${title} published to the ${ev.title} merch store.`
            : `${title} submitted for Admin approval before going live.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/merch error:", error);
    return NextResponse.json({ error: "Could not create merch item." }, { status: 500 });
  }
}
