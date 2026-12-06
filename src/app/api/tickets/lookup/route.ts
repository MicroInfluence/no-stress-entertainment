import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, toPlain, toPlainArray } from "@/lib/db";
import { generateTicketQrDataUrl } from "@/lib/qr";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { cleanEmail, cleanText } from "@/lib/sanitize";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = cleanEmail(body.email);
    const reference = cleanText(body.reference, 64).toUpperCase();

    if (!email || !reference) {
      return NextResponse.json(
        { error: "Enter both your checkout email and Order Reference." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ip = getClientIp(req);
    const lookupLimit = await checkRateLimit(db, `lookup:ip:${ip}`, 6, 15 * 60);
    if (!lookupLimit.allowed) {
      return rateLimitResponse(
        lookupLimit.retryAfterSeconds,
        "Too many ticket lookup attempts. Please wait a few minutes."
      );
    }

    const orderRow = await db.first(
      `SELECT o.*, e.title as event_title, e.slug as event_slug, e.venue, e.city, e.event_date, e.doors_open,
              tt.name as tier_name, tt.price_ngn
       FROM orders o
       JOIN events e ON e.id = o.event_id
       JOIN ticket_tiers tt ON tt.id = o.tier_id
       WHERE LOWER(o.buyer_email) = ? AND UPPER(o.reference) = ?`,
      email,
      reference
    );

    if (!orderRow) {
      return NextResponse.json(
        { error: "No matching paid order found for that email and Order Reference." },
        { status: 404 }
      );
    }

    const order = toPlain<Record<string, unknown>>(orderRow);
    if (order.payment_status !== "paid") {
      return NextResponse.json(
        { error: "This order is still pending payment confirmation." },
        { status: 402 }
      );
    }

    // If the logged-in user proved ownership via BOTH email and secret Order Reference, link this guest order safely
    let claimed = false;
    const sessionUser = await getCurrentUser();
    if (
      sessionUser &&
      sessionUser.role === "user" &&
      sessionUser.email.toLowerCase() === email &&
      !order.user_id
    ) {
      await db.run(
        "UPDATE orders SET user_id = ? WHERE id = ? AND user_id IS NULL",
        sessionUser.id,
        Number(order.id)
      );
      await db.run(
        "UPDATE tickets SET user_id = ? WHERE order_id = ? AND user_id IS NULL",
        sessionUser.id,
        Number(order.id)
      );
      claimed = true;
    }

    const rawTickets = toPlainArray<Record<string, unknown>>(
      await db.all("SELECT * FROM tickets WHERE order_id = ? ORDER BY id ASC", Number(order.id))
    );

    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const proto = req.headers.get("x-forwarded-proto");
    const tickets = await Promise.all(
      rawTickets.map(async (t) => {
        const qrDataUrl = await generateTicketQrDataUrl(String(t.ticket_code), host, proto);

        return {
          ...t,
          qr_data_url: qrDataUrl,
          event_title: order.event_title,
          event_slug: order.event_slug,
          venue: order.venue,
          city: order.city,
          event_date: order.event_date,
          doors_open: order.doors_open,
          tier_name: order.tier_name,
          price_ngn: order.price_ngn,
          order_reference: order.reference,
        };
      })
    );

    return NextResponse.json({ ok: true, claimed, tickets });
  } catch (error) {
    console.error("Guest ticket lookup error:", error);
    return NextResponse.json({ error: "Could not look up tickets right now." }, { status: 500 });
  }
}
