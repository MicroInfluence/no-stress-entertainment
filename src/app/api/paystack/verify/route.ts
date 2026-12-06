import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getDb, toPlain } from "@/lib/db";
import { fulfillPaidOrder, verifyPaystackTransactionRemote } from "@/lib/paystack";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const reference = String(body.reference || "").trim();
    const selectedChannel = String(body.channel || "card").trim();

    if (!reference) {
      return NextResponse.json({ error: "Paystack reference is required." }, { status: 400 });
    }

    const remote = await verifyPaystackTransactionRemote(reference);
    if (!remote.verified) {
      return NextResponse.json(
        { error: "Paystack has not confirmed payment for this reference yet." },
        { status: 402 }
      );
    }

    const channel =
      remote.raw.mode === "sandbox" ? selectedChannel : remote.channel;

    const fulfilled = await fulfillPaidOrder(reference, channel, remote.raw);

    const db = await getDb();
    const eventRow = await db.first(
      "SELECT title, slug, venue, city, event_date, doors_open, cover_image FROM events WHERE id = ?",
      Number(fulfilled.order.event_id)
    );
    const tierRow = await db.first(
      "SELECT name, price_ngn FROM ticket_tiers WHERE id = ?",
      Number(fulfilled.order.tier_id)
    );

    const eventInfo = toPlain<Record<string, unknown>>(eventRow);
    const tierInfo = toPlain<Record<string, unknown>>(tierRow);

    const ticketsWithQr = await Promise.all(
      fulfilled.tickets.map(async (t) => {
        const qrDataUrl = await QRCode.toDataURL(
          JSON.stringify({
            brand: "No Stress Entertainment",
            code: t.ticket_code,
            event: eventInfo.title,
            tier: tierInfo.name,
            holder: t.holder_name,
          }),
          {
            width: 240,
            margin: 1,
            color: { dark: "#070A12", light: "#FFFFFF" },
          }
        );
        return { ...t, qr_data_url: qrDataUrl };
      })
    );

    return NextResponse.json({
      ok: true,
      alreadyFulfilled: fulfilled.alreadyFulfilled,
      order: fulfilled.order,
      event: eventInfo,
      tier: tierInfo,
      tickets: ticketsWithQr,
    });
  } catch (error) {
    console.error("Paystack verify error:", error);
    const message = error instanceof Error ? error.message : "Payment verification failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
