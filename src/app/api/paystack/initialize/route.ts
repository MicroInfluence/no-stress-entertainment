import { NextResponse } from "next/server";
import { getDb, toPlain } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateServiceFee, generatePaystackReference } from "@/lib/format";
import { fulfillPaidOrder, initializePaystackTransaction, isLivePaystackConfigured } from "@/lib/paystack";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const eventId = Number(body.event_id);
    const tierId = Number(body.tier_id);
    const quantity = Math.max(1, Math.min(10, Math.round(Number(body.quantity) || 1)));
    const buyerName = String(body.buyer_name || "").trim();
    const buyerEmail = String(body.buyer_email || "").trim().toLowerCase();
    const buyerPhone = String(body.buyer_phone || "").trim();

    if (!eventId || !tierId || !buyerName || !buyerEmail) {
      return NextResponse.json(
        { error: "Please select a ticket tier and enter your full name and email." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const user = await getCurrentUser();

    const eventRow = await db.first(
      `SELECT e.id, e.title, e.slug, e.status, u.paystack_subaccount_code
       FROM events e
       JOIN users u ON u.id = e.organizer_id
       WHERE e.id = ?`,
      eventId
    );

    if (!eventRow) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    const ev = toPlain<{
      id: number;
      title: string;
      slug: string;
      status: string;
      paystack_subaccount_code: string;
    }>(eventRow);

    if (ev.status !== "published") {
      return NextResponse.json({ error: "Ticket sales are currently paused for this event." }, { status: 400 });
    }

    const tierRow = await db.first(
      "SELECT * FROM ticket_tiers WHERE id = ? AND event_id = ?",
      tierId,
      eventId
    );
    if (!tierRow) {
      return NextResponse.json({ error: "Selected ticket tier not found." }, { status: 404 });
    }
    const tier = toPlain<{
      id: number;
      name: string;
      price_ngn: number;
      quantity_total: number;
      quantity_sold: number;
    }>(tierRow);

    const remaining = tier.quantity_total - tier.quantity_sold;
    if (remaining < quantity) {
      return NextResponse.json(
        { error: `Only ${Math.max(0, remaining)} ticket(s) remaining in ${tier.name}.` },
        { status: 409 }
      );
    }

    const subtotal = tier.price_ngn * quantity;
    const serviceFee = calculateServiceFee(subtotal);
    const totalNgn = subtotal + serviceFee;
    const reference = generatePaystackReference();

    // Instant fulfillment for FREE passes (skip payment gateway)
    if (totalNgn === 0) {
      await db.run(
        `INSERT INTO orders (reference, user_id, buyer_name, buyer_email, buyer_phone, event_id, tier_id, quantity, unit_price_ngn, service_fee_ngn, total_ngn, currency, payment_status, payment_channel, paystack_access_code)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 'NGN', 'pending', 'free_pass', '')`,
        reference,
        user?.id ?? null,
        buyerName,
        buyerEmail,
        buyerPhone,
        ev.id,
        tier.id,
        quantity
      );

      await fulfillPaidOrder(reference, "free_pass", {
        event: "free_pass.issued",
        data: { reference, amount: 0, currency: "NGN", channel: "free_pass" },
      });

      return NextResponse.json({
        mode: "free",
        reference,
        authorizationUrl: `/checkout/verify?reference=${encodeURIComponent(reference)}&channel=free_pass`,
      });
    }

    // Temporary manual Bank Transfer checkout when live Paystack keys are not active
    if (!isLivePaystackConfigured()) {
      const btRef = reference.replace(/^NSE-PS-/, "NSE-BT-");
      await db.run(
        `INSERT INTO orders (reference, user_id, buyer_name, buyer_email, buyer_phone, event_id, tier_id, quantity, unit_price_ngn, service_fee_ngn, total_ngn, currency, payment_status, payment_channel, paystack_access_code)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NGN', 'pending_transfer', 'bank_transfer', '')`,
        btRef,
        user?.id ?? null,
        buyerName,
        buyerEmail,
        buyerPhone,
        ev.id,
        tier.id,
        quantity,
        tier.price_ngn,
        serviceFee,
        totalNgn
      );

      return NextResponse.json({
        mode: "bank_transfer",
        reference: btRef,
        authorizationUrl: `/checkout/verify?reference=${encodeURIComponent(btRef)}&mode=bank_transfer`,
      });
    }

    const origin =
      req.headers.get("origin") ||
      process.env.APP_URL ||
      "http://localhost:3000";

    const paystack = await initializePaystackTransaction({
      email: buyerEmail,
      amountNgn: totalNgn,
      reference,
      callbackUrl: `${origin}/checkout/verify?reference=${encodeURIComponent(reference)}`,
      subaccount: ev.paystack_subaccount_code || undefined,
      metadata: {
        event_id: ev.id,
        event_title: ev.title,
        tier_name: tier.name,
        quantity,
        buyer_name: buyerName,
      },
    });

    await db.run(
      `INSERT INTO orders (reference, user_id, buyer_name, buyer_email, buyer_phone, event_id, tier_id, quantity, unit_price_ngn, service_fee_ngn, total_ngn, currency, payment_status, payment_channel, paystack_access_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NGN', 'pending', ?, ?)`,
      reference,
      user?.id ?? null,
      buyerName,
      buyerEmail,
      buyerPhone,
      ev.id,
      tier.id,
      quantity,
      tier.price_ngn,
      serviceFee,
      totalNgn,
      paystack.mode === "live" ? "paystack_live" : "paystack_sandbox",
      paystack.accessCode
    );

    return NextResponse.json({
      mode: paystack.mode,
      reference: paystack.reference,
      accessCode: paystack.accessCode,
      authorizationUrl: paystack.authorizationUrl,
      summary: {
        eventTitle: ev.title,
        tierName: tier.name,
        quantity,
        unitPriceNgn: tier.price_ngn,
        serviceFeeNgn: serviceFee,
        totalNgn,
        buyerName,
        buyerEmail,
      },
    });
  } catch (error) {
    console.error("Paystack initialize error:", error);
    const message = error instanceof Error ? error.message : "Could not start Paystack checkout.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
