import { NextResponse } from "next/server";
import { getDb, toPlainArray } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { generateTicketQrDataUrl } from "@/lib/qr";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to view your account." }, { status: 401 });
    }

    const db = await getDb();

    const rawTickets = toPlainArray<Record<string, unknown>>(
      await db.all(
        `SELECT t.*, e.title as event_title, e.slug as event_slug, e.venue, e.city, e.event_date, e.doors_open, e.cover_image,
                tt.name as tier_name, tt.price_ngn, o.reference as order_reference, o.total_ngn as order_total_ngn, o.payment_channel
         FROM tickets t
         JOIN events e ON e.id = t.event_id
         JOIN ticket_tiers tt ON tt.id = t.tier_id
         JOIN orders o ON o.id = t.order_id
         WHERE t.user_id = ? OR LOWER(t.holder_email) = LOWER(?)
         ORDER BY t.created_at DESC`,
        user.id,
        user.email
      )
    );

    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const proto = req.headers.get("x-forwarded-proto");
    const tickets = await Promise.all(
      rawTickets.map(async (t) => {
        const qrDataUrl = await generateTicketQrDataUrl(String(t.ticket_code), host, proto);
        return { ...t, qr_data_url: qrDataUrl };
      })
    );

    const orders = toPlainArray<Record<string, unknown>>(
      await db.all(
        `SELECT o.*, e.title as event_title, e.slug as event_slug, tt.name as tier_name
         FROM orders o
         JOIN events e ON e.id = o.event_id
         JOIN ticket_tiers tt ON tt.id = o.tier_id
         WHERE o.user_id = ? OR LOWER(o.buyer_email) = LOWER(?)
         ORDER BY o.created_at DESC`,
        user.id,
        user.email
      )
    );

    const savedEvents = toPlainArray<Record<string, unknown>>(
      await db.all(
        `SELECT e.*,
                (SELECT MIN(price_ngn) FROM ticket_tiers WHERE event_id = e.id) as min_price_ngn
         FROM saved_events se
         JOIN events e ON e.id = se.event_id
         WHERE se.user_id = ?
         ORDER BY se.created_at DESC`,
        user.id
      )
    );

    const merchOrders = toPlainArray<Record<string, unknown>>(
      await db.all(
        `SELECT mo.*, m.title as merch_title, e.title as event_title, e.slug as event_slug
         FROM merch_orders mo
         JOIN merch_items m ON m.id = mo.merch_id
         JOIN events e ON e.id = mo.event_id
         WHERE mo.user_id = ? OR LOWER(mo.buyer_email) = LOWER(?)
         ORDER BY mo.created_at DESC`,
        user.id,
        user.email
      )
    );

    return NextResponse.json({
      user,
      tickets,
      orders,
      merchOrders,
      savedEvents,
    });
  } catch (error) {
    console.error("Account summary error:", error);
    return NextResponse.json({ error: "Could not load account summary." }, { status: 500 });
  }
}
