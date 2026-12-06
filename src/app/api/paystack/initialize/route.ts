import { NextResponse } from "next/server";
import { getDb, toPlain, toPlainArray } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateServiceFee, generatePaystackReference } from "@/lib/format";
import { fulfillPaidOrder, initializePaystackTransaction, isLivePaystackConfigured } from "@/lib/paystack";
import {
  checkRateLimit,
  getClientIp,
  normalizePhoneNumber,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { cleanEmail, cleanText } from "@/lib/sanitize";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const eventId = Number(body.event_id);
    const tierId = Number(body.tier_id);
    const requestedQty = Math.round(Number(body.quantity) || 1);
    const buyerName = cleanText(body.buyer_name, 120);
    const buyerEmail = cleanEmail(body.buyer_email);
    const buyerPhone = cleanText(body.buyer_phone, 32);
    const normalizedPhone = normalizePhoneNumber(buyerPhone);

    if (requestedQty > 1) {
      return NextResponse.json(
        { error: "Limit is 1 ticket per person to prevent ticket reselling." },
        { status: 400 }
      );
    }
    const quantity = 1;

    if (!eventId || !tierId || !buyerName || !buyerEmail) {
      return NextResponse.json(
        { error: "Please select a ticket tier and enter your full name and email." },
        { status: 400 }
      );
    }

    if (!normalizedPhone || normalizedPhone.length < 10 || normalizedPhone.length > 15) {
      return NextResponse.json(
        { error: "Please enter a valid WhatsApp or phone number (e.g. 0814 000 0000)." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ip = getClientIp(req);
    const checkoutLimit = await checkRateLimit(db, `checkout:ip:${ip}`, 6, 15 * 60);
    if (!checkoutLimit.allowed) {
      return rateLimitResponse(
        checkoutLimit.retryAfterSeconds,
        "Too many checkout requests from this network. Please wait a few minutes."
      );
    }

    const user = await getCurrentUser();

    // Anti-reselling rule: 1 ticket per email or phone number per event
    const activeEventOrders = toPlainArray<{
      reference: string;
      buyer_email: string;
      buyer_phone: string;
      payment_status: string;
      created_at: string;
    }>(
      await db.all(
        `SELECT reference, buyer_email, buyer_phone, payment_status, created_at
         FROM orders
         WHERE event_id = ?
           AND (
             payment_status IN ('paid', 'awaiting_verification')
             OR (payment_status IN ('pending', 'pending_transfer') AND datetime(created_at) >= datetime('now', '-30 minutes'))
           )`,
        eventId
      )
    );

    const existingDuplicate = activeEventOrders.find((o) => {
      const emailMatch = String(o.buyer_email || "").trim().toLowerCase() === buyerEmail;
      const phoneMatch =
        normalizedPhone.length >= 10 &&
        normalizePhoneNumber(String(o.buyer_phone || "")) === normalizedPhone;
      return emailMatch || phoneMatch;
    });

    if (existingDuplicate) {
      const isPendingOnly =
        existingDuplicate.payment_status === "pending_transfer" ||
        existingDuplicate.payment_status === "pending";
      const isSameEmail =
        String(existingDuplicate.buyer_email || "").trim().toLowerCase() === buyerEmail;

      if (isPendingOnly && isSameEmail) {
        return NextResponse.json(
          {
            error: `You already have an active checkout (${existingDuplicate.reference}) for this event. Complete your transfer there instead of creating a duplicate order.`,
            existingReference: existingDuplicate.reference,
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          error:
            "Anti-reselling policy: each email address and phone number is limited to 1 ticket per event.",
        },
        { status: 409 }
      );
    }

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
      "paystack_live",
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
