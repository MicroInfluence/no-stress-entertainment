import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getDb, toPlain, toPlainArray } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const reference = String(body.reference || "").trim().toUpperCase();

    if (!email || !reference) {
      return NextResponse.json(
        { error: "Enter both your checkout email and Paystack order reference." },
        { status: 400 }
      );
    }

    const db = getDb();
    const orderRow = db
      .prepare(
        `SELECT o.*, e.title as event_title, e.slug as event_slug, e.venue, e.city, e.event_date, e.doors_open,
                tt.name as tier_name, tt.price_ngn
         FROM orders o
         JOIN events e ON e.id = o.event_id
         JOIN ticket_tiers tt ON tt.id = o.tier_id
         WHERE LOWER(o.buyer_email) = ? AND UPPER(o.reference) = ?`
      )
      .get(email, reference);

    if (!orderRow) {
      return NextResponse.json(
        { error: "No matching paid order found for that email and Paystack reference." },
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

    const rawTickets = toPlainArray<Record<string, unknown>>(
      db.prepare("SELECT * FROM tickets WHERE order_id = ? ORDER BY id ASC").all(Number(order.id))
    );

    const tickets = await Promise.all(
      rawTickets.map(async (t) => {
        const qrDataUrl = await QRCode.toDataURL(
          JSON.stringify({
            brand: "No Stress Entertainment",
            code: t.ticket_code,
            event: order.event_title,
            tier: order.tier_name,
            holder: t.holder_name,
          }),
          {
            width: 220,
            margin: 1,
            color: { dark: "#070A12", light: "#FFFFFF" },
          }
        );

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

    return NextResponse.json({ ok: true, tickets });
  } catch (error) {
    console.error("Guest ticket lookup error:", error);
    return NextResponse.json({ error: "Could not look up tickets right now." }, { status: 500 });
  }
}
