import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, toPlain } from "@/lib/db";
import { parseMerchRow } from "@/lib/merch";
import { cleanSafeMediaUrl, cleanText } from "@/lib/sanitize";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json({ error: "Organizer or Admin privileges required." }, { status: 403 });
    }

    const { slug } = await context.params;
    const db = await getDb();
    const existingRow = await db.first<Record<string, unknown>>(
      "SELECT * FROM merch_items WHERE slug = ?",
      slug
    );
    if (!existingRow) {
      return NextResponse.json({ error: "Merch item not found." }, { status: 404 });
    }
    const existing = toPlain<Record<string, unknown>>(existingRow);

    if (user.role !== "admin" && Number(existing.organizer_id) !== user.id) {
      return NextResponse.json(
        { error: "You do not have permission to manage this merch item." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const nextTitle =
      body.title !== undefined ? cleanText(body.title, 140) || String(existing.title) : String(existing.title);
    const nextDescription =
      body.description !== undefined
        ? cleanText(body.description, 2500, { multiline: true })
        : String(existing.description || "");
    const nextPrice =
      body.price_ngn !== undefined
        ? Math.max(0, Math.round(Number(body.price_ngn) || 0))
        : Number(existing.price_ngn);
    const stockSold = Number(existing.stock_sold || 0);
    const nextStockTotal =
      body.stock_total !== undefined
        ? Math.min(10000, Math.max(Math.max(1, stockSold), Math.round(Number(body.stock_total) || 1)))
        : Number(existing.stock_total);
    const nextFulfillmentNote =
      body.fulfillment_note !== undefined
        ? cleanText(body.fulfillment_note, 300)
        : String(existing.fulfillment_note || "");

    let nextSizesJson = String(existing.sizes_json || '["One Size"]');
    if (body.sizes !== undefined) {
      const rawSizes = Array.isArray(body.sizes)
        ? body.sizes
        : String(body.sizes || "").split(",");
      const cleanSizes = rawSizes.map((s: unknown) => cleanText(s, 20)).filter(Boolean).slice(0, 10);
      if (cleanSizes.length > 0) nextSizesJson = JSON.stringify(cleanSizes);
    }

    let nextVariantsJson = String(existing.variants_json || "[]");
    let nextImagesJson = String(existing.images_json || "[]");
    if (Array.isArray(body.variants)) {
      const cleanVariants = body.variants
        .map((v: Record<string, unknown>) => ({
          name: cleanText(v?.name, 40),
          image: cleanSafeMediaUrl(v?.image),
        }))
        .filter((v: { name: string; image: string }) => Boolean(v.name && v.image))
        .slice(0, 10);
      if (cleanVariants.length > 0) {
        nextVariantsJson = JSON.stringify(cleanVariants);
        nextImagesJson = JSON.stringify(
          Array.from(new Set(cleanVariants.map((v: { image: string }) => v.image)))
        );
      }
    }

    let nextStatus = String(existing.status || "published");
    if (typeof body.status === "string") {
      const requestedStatus = body.status.trim();
      if (user.role === "admin") {
        if (["published", "paused", "pending"].includes(requestedStatus)) {
          nextStatus = requestedStatus;
        }
      } else {
        // Organizers cannot self-approve a pending item, but can toggle published <-> paused once approved
        if (nextStatus !== "pending" && ["published", "paused"].includes(requestedStatus)) {
          nextStatus = requestedStatus;
        }
      }
    }

    await db.run(
      `UPDATE merch_items
       SET title = ?,
           description = ?,
           price_ngn = ?,
           stock_total = ?,
           sizes_json = ?,
           variants_json = ?,
           images_json = ?,
           fulfillment_note = ?,
           status = ?
       WHERE id = ?`,
      nextTitle,
      nextDescription,
      nextPrice,
      nextStockTotal,
      nextSizesJson,
      nextVariantsJson,
      nextImagesJson,
      nextFulfillmentNote,
      nextStatus,
      Number(existing.id)
    );

    const updated = await db.first<Record<string, unknown>>(
      `SELECT m.*, e.title as event_title, e.slug as event_slug
       FROM merch_items m
       JOIN events e ON e.id = m.event_id
       WHERE m.id = ?`,
      Number(existing.id)
    );

    return NextResponse.json({
      ok: true,
      merch: updated ? parseMerchRow(updated) : null,
      message: "Merch item updated.",
    });
  } catch (error) {
    console.error("PATCH /api/merch/[slug] error:", error);
    return NextResponse.json({ error: "Could not update merch item." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json({ error: "Organizer or Admin privileges required." }, { status: 403 });
    }

    const { slug } = await context.params;
    const db = await getDb();
    const existingRow = await db.first<Record<string, unknown>>(
      "SELECT * FROM merch_items WHERE slug = ?",
      slug
    );
    if (!existingRow) {
      return NextResponse.json({ error: "Merch item not found." }, { status: 404 });
    }
    const existing = toPlain<Record<string, unknown>>(existingRow);

    if (user.role !== "admin" && Number(existing.organizer_id) !== user.id) {
      return NextResponse.json(
        { error: "You do not have permission to delete this merch item." },
        { status: 403 }
      );
    }

    const orderCount = Number(
      (
        await db.first<{ c: number }>(
          "SELECT COUNT(*) as c FROM merch_orders WHERE merch_id = ?",
          Number(existing.id)
        )
      )?.c ?? 0
    );

    if (Number(existing.stock_sold || 0) > 0 || orderCount > 0) {
      return NextResponse.json(
        { error: "This merch item already has orders. Pause it instead of deleting." },
        { status: 409 }
      );
    }

    await db.run("DELETE FROM merch_items WHERE id = ?", Number(existing.id));
    return NextResponse.json({ ok: true, message: "Merch item deleted." });
  } catch (error) {
    console.error("DELETE /api/merch/[slug] error:", error);
    return NextResponse.json({ error: "Could not delete merch item." }, { status: 500 });
  }
}
