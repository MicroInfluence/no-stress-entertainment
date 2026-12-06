import { NextResponse } from "next/server";
import { getDb, toPlain, toPlainArray } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const db = await getDb();
    const user = await getCurrentUser();

    const row = await db.first(
      `SELECT e.*, u.name as organizer_name, u.organization_name, u.verified as organizer_verified, u.paystack_subaccount_code
       FROM events e
       JOIN users u ON u.id = e.organizer_id
       WHERE e.slug = ?`,
      slug
    );

    if (!row) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const ev = toPlain<Record<string, unknown>>(row);
    const tiers = toPlainArray<Record<string, unknown>>(
      await db.all(
        "SELECT * FROM ticket_tiers WHERE event_id = ? ORDER BY price_ngn ASC",
        Number(ev.id)
      )
    ).map((t) => ({
      ...t,
      perks: parseArr(t.perks_json),
      remaining: Math.max(0, Number(t.quantity_total) - Number(t.quantity_sold)),
    }));

    let saved = false;
    if (user) {
      const s = await db.first(
        "SELECT 1 FROM saved_events WHERE user_id = ? AND event_id = ?",
        user.id,
        Number(ev.id)
      );
      saved = Boolean(s);
    }

    return NextResponse.json({
      event: {
        ...ev,
        highlights: parseArr(ev.highlights_json),
        tiers,
        saved,
      },
    });
  } catch (error) {
    console.error("GET /api/events/[slug] error:", error);
    return NextResponse.json({ error: "Unable to load event." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

    const { slug } = await context.params;
    const db = await getDb();
    const existingRow = await db.first("SELECT * FROM events WHERE slug = ?", slug);
    if (!existingRow) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    const existing = toPlain<{ id: number; organizer_id: number; status: string; featured: number }>(existingRow);

    if (user.role !== "admin" && existing.organizer_id !== user.id) {
      return NextResponse.json({ error: "Not authorized to modify this event." }, { status: 403 });
    }

    const body = await req.json();

    if (user.role === "admin") {
      const nextStatus =
        body.status && ["published", "pending", "suspended"].includes(body.status)
          ? body.status
          : existing.status;
      const nextFeatured =
        typeof body.featured === "boolean"
          ? body.featured
            ? 1
            : 0
          : existing.featured;

      await db.run(
        "UPDATE events SET status = ?, featured = ? WHERE id = ?",
        nextStatus,
        nextFeatured,
        existing.id
      );
    }

    if (body.title || body.venue || body.description) {
      await db.run(
        `UPDATE events
         SET title = COALESCE(?, title),
             tagline = COALESCE(?, tagline),
             venue = COALESCE(?, venue),
             description = COALESCE(?, description)
         WHERE id = ?`,
        body.title ?? null,
        body.tagline ?? null,
        body.venue ?? null,
        body.description ?? null,
        existing.id
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/events/[slug] error:", error);
    return NextResponse.json({ error: "Failed to update event." }, { status: 500 });
  }
}

function parseArr(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  try {
    const p = JSON.parse(raw);
    return Array.isArray(p) ? p.map(String) : [];
  } catch {
    return [];
  }
}
