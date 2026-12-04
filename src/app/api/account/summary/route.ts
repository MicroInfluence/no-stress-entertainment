import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getDb, toPlainArray } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to view your account." }, { status: 401 });
    }

    const db = getDb();

    const rawTickets = toPlainArray<Record<string, unknown>>(
      db
        .prepare(
          `SELECT t.*, e.title as event_title, e.slug as event_slug, e.venue, e.city, e.event_date, e.doors_open, e.cover_image,
                  tt.name as tier_name, tt.price_ngn, o.reference as order_reference, o.total_ngn as order_total_ngn, o.payment_channel
           FROM tickets t
           JOIN events e ON e.id = t.event_id
           JOIN ticket_tiers tt ON tt.id = t.tier_id
           JOIN orders o ON o.id = t.order_id
           WHERE t.user_id = ? OR LOWER(t.holder_email) = LOWER(?)
           ORDER BY t.created_at DESC`
        )
        .all(user.id, user.email)
    );

    const tickets = await Promise.all(
      rawTickets.map(async (t) => {
        const qrDataUrl = await QRCode.toDataURL(
          JSON.stringify({
            brand: "No Stress Entertainment",
            code: t.ticket_code,
            event: t.event_title,
            tier: t.tier_name,
            holder: t.holder_name,
          }),
          {
            width: 220,
            margin: 1,
            color: { dark: "#070A12", light: "#FFFFFF" },
          }
        );
        return { ...t, qr_data_url: qrDataUrl };
      })
    );

    const orders = toPlainArray<Record<string, unknown>>(
      db
        .prepare(
          `SELECT o.*, e.title as event_title, e.slug as event_slug, tt.name as tier_name
           FROM orders o
           JOIN events e ON e.id = o.event_id
           JOIN ticket_tiers tt ON tt.id = o.tier_id
           WHERE o.user_id = ? OR LOWER(o.buyer_email) = LOWER(?)
           ORDER BY o.created_at DESC`
        )
        .all(user.id, user.email)
    );

    const savedEvents = toPlainArray<Record<string, unknown>>(
      db
        .prepare(
          `SELECT e.*,
                  (SELECT MIN(price_ngn) FROM ticket_tiers WHERE event_id = e.id) as min_price_ngn
           FROM saved_events se
           JOIN events e ON e.id = se.event_id
           WHERE se.user_id = ?
           ORDER BY se.created_at DESC`
        )
        .all(user.id)
    );

    return NextResponse.json({
      user,
      tickets,
      orders,
      savedEvents,
    });
  } catch (error) {
    console.error("Account summary error:", error);
    return NextResponse.json({ error: "Could not load account summary." }, { status: 500 });
  }
}
