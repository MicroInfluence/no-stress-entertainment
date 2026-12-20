import { NextResponse } from "next/server";
import { DbClient, getDb, toPlain, toPlainArray } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sendAdminEventReviewAlertEmail } from "@/lib/email";
import { cleanSafeMediaUrl, cleanText } from "@/lib/sanitize";
import { COMING_SOON_DATE, isComingSoonDate } from "@/lib/format";
import { parseMerchRow } from "@/lib/merch";

export interface EditableTierInput {
  id?: number;
  name: string;
  description: string;
  price_ngn: number;
  quantity_total: number;
  perks: string[];
}

export interface StagedEventChanges {
  title: string;
  tagline: string;
  description: string;
  vibe: string;
  city: string;
  venue: string;
  address: string;
  event_date: string;
  doors_open: string;
  cover_image: string;
  gallery_images?: string[];
  performers?: string[];
  highlights: string[];
  tiers?: EditableTierInput[];
  submitted_at?: string;
  submitted_by?: string;
}

function parseArr(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((x) => String(x).trim()).filter(Boolean);
  if (typeof raw !== "string") return [];
  try {
    const p = JSON.parse(raw);
    return Array.isArray(p) ? p.map((x) => String(x).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function parsePendingChanges(raw: unknown): StagedEventChanges | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as StagedEventChanges;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function sanitizePerformers(raw: unknown): string[] {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
    ? raw.split(",")
    : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    const cleaned = cleanText(item, 80);
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      out.push(cleaned);
    }
    if (out.length >= 12) break;
  }
  return out;
}

function sanitizeGallery(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const safe = cleanSafeMediaUrl(item);
    if (safe && !seen.has(safe)) {
      seen.add(safe);
      out.push(safe);
    }
    if (out.length >= 8) break;
  }
  return out;
}

function sanitizeTierInputs(rawTiers: unknown): EditableTierInput[] | undefined {
  if (!Array.isArray(rawTiers) || rawTiers.length === 0) return undefined;
  return rawTiers.map((t: Record<string, unknown>) => ({
    id: t.id ? Number(t.id) : undefined,
    name: String(t.name || "Standard Pass").trim(),
    description: String(t.description || "").trim(),
    price_ngn: Math.max(0, Math.round(Number(t.price_ngn) || 0)),
    quantity_total: Math.max(1, Math.round(Number(t.quantity_total) || 50)),
    perks: parseArr(t.perks),
  }));
}

function normalizeEventDate(rawDate: unknown, fallbackIso: string): string {
  const str = String(rawDate || "").trim();
  if (!str) return fallbackIso;
  if (isComingSoonDate(str)) return COMING_SOON_DATE;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return fallbackIso;
  return parsed.toISOString();
}

async function applyEventChanges(
  db: DbClient,
  eventId: number,
  current: Record<string, unknown>,
  changes: Partial<StagedEventChanges>
) {
  const nextTitle = cleanText(changes.title, 140) || String(current.title);
  const nextTagline =
    changes.tagline !== undefined ? cleanText(changes.tagline, 220) : String(current.tagline || "");
  const nextDescription =
    changes.description !== undefined
      ? cleanText(changes.description, 5000, { multiline: true })
      : String(current.description || "");
  const nextVibe = cleanText(changes.vibe, 40) || String(current.vibe || "Live Music");
  const nextCity = cleanText(changes.city, 60) || String(current.city || "Lagos");
  const nextVenue = cleanText(changes.venue, 140) || String(current.venue || "");
  const nextAddress =
    changes.address !== undefined ? cleanText(changes.address, 240) : String(current.address || "");
  const nextDate = normalizeEventDate(changes.event_date, String(current.event_date));
  const nextDoors = cleanText(changes.doors_open, 80) || String(current.doors_open || "6:00 PM");
  const nextCover =
    (changes.cover_image !== undefined ? cleanSafeMediaUrl(changes.cover_image) : "") ||
    String(current.cover_image || "");
  const nextGalleryImages =
    changes.gallery_images !== undefined
      ? JSON.stringify(sanitizeGallery(changes.gallery_images))
      : String(current.gallery_images_json || "[]");
  const nextPerformers =
    changes.performers !== undefined
      ? JSON.stringify(sanitizePerformers(changes.performers))
      : String(current.performers_json || "[]");
  const nextHighlights =
    changes.highlights !== undefined
      ? JSON.stringify(changes.highlights)
      : String(current.highlights_json || "[]");

  await db.run(
    `UPDATE events
     SET title = ?,
         tagline = ?,
         description = ?,
         vibe = ?,
         city = ?,
         venue = ?,
         address = ?,
         event_date = ?,
         doors_open = ?,
         cover_image = ?,
         gallery_images_json = ?,
         performers_json = ?,
         highlights_json = ?
     WHERE id = ?`,
    nextTitle,
    nextTagline,
    nextDescription,
    nextVibe,
    nextCity,
    nextVenue,
    nextAddress,
    nextDate,
    nextDoors,
    nextCover,
    nextGalleryImages,
    nextPerformers,
    nextHighlights,
    eventId
  );

  if (changes.tiers && changes.tiers.length > 0) {
    const existingTiers = await db.all<{ id: number; quantity_sold: number }>(
      "SELECT id, quantity_sold FROM ticket_tiers WHERE event_id = ?",
      eventId
    );
    const soldMap = new Map(existingTiers.map((t) => [Number(t.id), Number(t.quantity_sold)]));

    for (const tier of changes.tiers) {
      const perksJson = JSON.stringify(
        tier.perks.length > 0 ? tier.perks : ["Instant QR Entry"]
      );
      if (tier.id && soldMap.has(tier.id)) {
        const minAllowed = Math.max(1, soldMap.get(tier.id) || 0);
        const safeTotal = Math.max(minAllowed, tier.quantity_total);
        await db.run(
          `UPDATE ticket_tiers
           SET name = ?, description = ?, price_ngn = ?, quantity_total = ?, perks_json = ?
           WHERE id = ? AND event_id = ?`,
          tier.name,
          tier.description,
          tier.price_ngn,
          safeTotal,
          perksJson,
          tier.id,
          eventId
        );
      } else {
        await db.run(
          `INSERT INTO ticket_tiers (event_id, name, description, price_ngn, quantity_total, quantity_sold, perks_json)
           VALUES (?, ?, ?, ?, ?, 0, ?)`,
          eventId,
          tier.name,
          tier.description,
          tier.price_ngn,
          Math.max(1, tier.quantity_total),
          perksJson
        );
      }
    }
  }
}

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
    const canSeeReviewState =
      user && (user.role === "admin" || Number(ev.organizer_id) === Number(user.id));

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

    const pendingChanges = canSeeReviewState
      ? parsePendingChanges(ev.pending_changes_json)
      : null;

    const merchRows = toPlainArray<Record<string, unknown>>(
      await db.all(
        `SELECT m.*, e.title as event_title, e.slug as event_slug, e.event_date, e.venue as event_venue, e.city as event_city
         FROM merch_items m
         JOIN events e ON e.id = m.event_id
         WHERE m.event_id = ? AND m.status = 'published'
         ORDER BY m.created_at DESC`,
        Number(ev.id)
      )
    );
    const merch = merchRows.map(parseMerchRow);

    return NextResponse.json({
      event: {
        ...ev,
        pending_changes_json: canSeeReviewState ? ev.pending_changes_json : null,
        pending_changes: pendingChanges,
        review_note: canSeeReviewState ? ev.review_note || "" : "",
        highlights: parseArr(ev.highlights_json),
        performers: parseArr(ev.performers_json),
        gallery_images: parseArr(ev.gallery_images_json),
        tiers,
        merch,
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
    const existing = toPlain<Record<string, unknown>>(existingRow);
    const eventId = Number(existing.id);

    if (user.role !== "admin" && Number(existing.organizer_id) !== user.id) {
      return NextResponse.json({ error: "Not authorized to modify this event." }, { status: 403 });
    }

    const body = await req.json();

    // ==================== ADMIN ACTIONS ====================
    if (user.role === "admin") {
      // 1. Explicit review decision on pending changes or pending new event
      if (body.review_action === "approve") {
        const staged = parsePendingChanges(existing.pending_changes_json);
        if (staged) {
          await applyEventChanges(db, eventId, existing, staged);
        }
        await db.run(
          "UPDATE events SET status = 'published', pending_changes_json = NULL, review_note = '' WHERE id = ?",
          eventId
        );
        return NextResponse.json({
          ok: true,
          message: staged
            ? "Proposed changes approved and published live."
            : "Event approved and published live.",
        });
      }

      if (body.review_action === "reject") {
        const note = String(body.review_note || "Changes not approved by No Stress HQ.").trim();
        const hadPendingChanges = Boolean(parsePendingChanges(existing.pending_changes_json));
        const nextStatus =
          !hadPendingChanges && existing.status === "pending"
            ? "suspended"
            : String(existing.status);

        await db.run(
          "UPDATE events SET status = ?, pending_changes_json = NULL, review_note = ? WHERE id = ?",
          nextStatus,
          note,
          eventId
        );
        return NextResponse.json({
          ok: true,
          message: hadPendingChanges
            ? "Proposed changes rejected. Live event remains unchanged."
            : "Pending event rejected and paused.",
        });
      }

      // 2. Direct moderation toggles (status / featured)
      const nextStatus =
        body.status && ["published", "pending", "suspended"].includes(body.status)
          ? String(body.status)
          : String(existing.status);
      const nextFeatured =
        typeof body.featured === "boolean"
          ? body.featured
            ? 1
            : 0
          : Number(existing.featured || 0);

      await db.run(
        "UPDATE events SET status = ?, featured = ? WHERE id = ?",
        nextStatus,
        nextFeatured,
        eventId
      );

      // 3. Direct full event + tiers edit by Admin
      const hasDetailFields =
        body.title !== undefined ||
        body.tagline !== undefined ||
        body.description !== undefined ||
        body.vibe !== undefined ||
        body.city !== undefined ||
        body.venue !== undefined ||
        body.address !== undefined ||
        body.event_date !== undefined ||
        body.doors_open !== undefined ||
        body.cover_image !== undefined ||
        body.gallery_images !== undefined ||
        body.performers !== undefined ||
        body.highlights !== undefined ||
        body.tiers !== undefined;

      if (hasDetailFields || body.coming_soon !== undefined) {
        const isComingSoon =
          Boolean(body.coming_soon) || isComingSoonDate(String(body.event_date || ""));
        await applyEventChanges(db, eventId, existing, {
          title: body.title !== undefined ? String(body.title) : undefined,
          tagline: body.tagline !== undefined ? String(body.tagline) : undefined,
          description: body.description !== undefined ? String(body.description) : undefined,
          vibe: body.vibe !== undefined ? String(body.vibe) : undefined,
          city: body.city !== undefined ? String(body.city) : undefined,
          venue: isComingSoon
            ? "Coming Soon"
            : body.venue !== undefined
            ? String(body.venue)
            : undefined,
          address: isComingSoon
            ? "Coming Soon"
            : body.address !== undefined
            ? String(body.address)
            : undefined,
          event_date: isComingSoon
            ? COMING_SOON_DATE
            : body.event_date !== undefined
            ? String(body.event_date)
            : undefined,
          doors_open: isComingSoon
            ? "Coming Soon"
            : body.doors_open !== undefined
            ? String(body.doors_open)
            : undefined,
          cover_image: body.cover_image !== undefined ? String(body.cover_image) : undefined,
          gallery_images:
            body.gallery_images !== undefined ? sanitizeGallery(body.gallery_images) : undefined,
          performers:
            body.performers !== undefined ? sanitizePerformers(body.performers) : undefined,
          highlights: body.highlights !== undefined ? parseArr(body.highlights) : undefined,
          tiers: sanitizeTierInputs(body.tiers),
        });

        if (body.clear_pending) {
          await db.run(
            "UPDATE events SET pending_changes_json = NULL, review_note = '' WHERE id = ?",
            eventId
          );
        }
      }

      return NextResponse.json({
        ok: true,
        message: "Event updated successfully.",
      });
    }

    // ==================== ORGANIZER STAGED EDIT (REQUIRES ADMIN REVIEW) ====================
    const isComingSoonEdit =
      Boolean(body.coming_soon) || isComingSoonDate(String(body.event_date || ""));
    const safeCover =
      body.cover_image !== undefined
        ? cleanSafeMediaUrl(body.cover_image) || String(existing.cover_image ?? "")
        : String(existing.cover_image ?? "");

    const stagedPayload: StagedEventChanges = {
      title: cleanText(body.title ?? existing.title, 140),
      tagline: cleanText(body.tagline ?? existing.tagline ?? "", 220),
      description: cleanText(body.description ?? existing.description ?? "", 5000, {
        multiline: true,
      }),
      vibe: cleanText(body.vibe ?? existing.vibe ?? "Live Music", 40),
      city: cleanText(body.city ?? existing.city ?? "Lagos", 60),
      venue: isComingSoonEdit ? "Coming Soon" : cleanText(body.venue ?? existing.venue ?? "", 140),
      address: isComingSoonEdit
        ? "Coming Soon"
        : cleanText(body.address ?? existing.address ?? "", 240),
      event_date: isComingSoonEdit
        ? COMING_SOON_DATE
        : normalizeEventDate(body.event_date, String(existing.event_date)),
      doors_open: isComingSoonEdit
        ? "Coming Soon"
        : cleanText(body.doors_open ?? existing.doors_open ?? "6:00 PM", 80),
      cover_image: safeCover,
      gallery_images:
        body.gallery_images !== undefined
          ? sanitizeGallery(body.gallery_images)
          : parseArr(existing.gallery_images_json),
      performers:
        body.performers !== undefined
          ? sanitizePerformers(body.performers)
          : parseArr(existing.performers_json),
      highlights:
        body.highlights !== undefined
          ? parseArr(body.highlights)
          : parseArr(existing.highlights_json),
      tiers: sanitizeTierInputs(body.tiers),
      submitted_at: new Date().toISOString(),
      submitted_by: user.organization_name || user.name,
    };

    if (!stagedPayload.title || !stagedPayload.venue || !stagedPayload.description) {
      return NextResponse.json(
        { error: "Title, venue, and description are required." },
        { status: 400 }
      );
    }

    await db.run(
      "UPDATE events SET pending_changes_json = ?, review_note = '' WHERE id = ?",
      JSON.stringify(stagedPayload),
      eventId
    );

    await sendAdminEventReviewAlertEmail({
      kind: "event_edit",
      eventTitle: stagedPayload.title,
      organizerName: user.organization_name || user.name,
      organizerEmail: user.email,
      city: stagedPayload.city,
      venue: stagedPayload.venue,
    });

    return NextResponse.json({
      ok: true,
      pendingReview: true,
      message: "Changes submitted for Admin review. Live event stays unchanged until approved.",
    });
  } catch (error) {
    console.error("PATCH /api/events/[slug] error:", error);
    return NextResponse.json({ error: "Failed to update event." }, { status: 500 });
  }
}
