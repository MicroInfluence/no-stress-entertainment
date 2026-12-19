import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, toPlain } from "@/lib/db";
import { generateMerchReference } from "@/lib/format";
import { parseMerchRow } from "@/lib/merch";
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
    const merchId = Number(body.merch_id);
    const quantity = Math.min(10, Math.max(1, Math.round(Number(body.quantity) || 1)));
    const buyerName = cleanText(body.buyer_name, 120);
    const buyerEmail = cleanEmail(body.buyer_email);
    const buyerPhone = cleanText(body.buyer_phone, 32);
    const normalizedPhone = normalizePhoneNumber(buyerPhone);
    const requestedVariant = cleanText(body.selected_variant, 60);
    const requestedSize = cleanText(body.selected_size, 20);
    const deliveryMethod =
      body.delivery_method === "delivery" ? "delivery" : "venue_pickup";
    const deliveryAddress = cleanText(body.delivery_address, 280);

    if (!merchId || !buyerName || !buyerEmail) {
      return NextResponse.json(
        { error: "Please enter your full name and valid email address." },
        { status: 400 }
      );
    }

    if (!normalizedPhone || normalizedPhone.length < 10 || normalizedPhone.length > 15) {
      return NextResponse.json(
        { error: "Please enter a valid WhatsApp or phone number (e.g. 0814 000 0000)." },
        { status: 400 }
      );
    }

    if (deliveryMethod === "delivery" && !deliveryAddress) {
      return NextResponse.json(
        { error: "Please enter your delivery address or select Event Desk Pickup." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ip = getClientIp(req);
    const limit = await checkRateLimit(db, `merch_checkout:ip:${ip}`, 6, 15 * 60);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Too many merch checkout requests from this network. Please wait a few minutes."
      );
    }

    const row = await db.first<Record<string, unknown>>(
      `SELECT m.*, e.status as event_status, e.title as event_title, e.slug as event_slug
       FROM merch_items m
       JOIN events e ON e.id = m.event_id
       WHERE m.id = ?`,
      merchId
    );
    if (!row) {
      return NextResponse.json({ error: "Merch item not found." }, { status: 404 });
    }
    const plain = toPlain<Record<string, unknown>>(row);
    const merch = parseMerchRow(plain);

    if (merch.status !== "published" || plain.event_status !== "published") {
      return NextResponse.json(
        { error: "This merch item is not currently available for sale." },
        { status: 400 }
      );
    }

    if (merch.remaining < quantity) {
      return NextResponse.json(
        { error: `Only ${merch.remaining} item(s) left in stock.` },
        { status: 409 }
      );
    }

    let selectedVariant = requestedVariant;
    if (merch.variants.length > 0) {
      const matched = merch.variants.find(
        (v) => v.name.toLowerCase() === requestedVariant.toLowerCase()
      );
      if (!matched) {
        return NextResponse.json(
          { error: "Please select a valid color/style option." },
          { status: 400 }
        );
      }
      selectedVariant = matched.name;
    }

    let selectedSize = requestedSize;
    if (merch.sizes.length > 0) {
      const matched = merch.sizes.find(
        (s) => s.toLowerCase() === requestedSize.toLowerCase()
      );
      if (!matched) {
        return NextResponse.json(
          { error: "Please select a valid size." },
          { status: 400 }
        );
      }
      selectedSize = matched;
    }

    const unitPriceNgn = merch.price_ngn;
    const serviceFeeNgn = 0;
    const totalNgn = unitPriceNgn * quantity + serviceFeeNgn;
    const reference = generateMerchReference();
    const user = await getCurrentUser();

    await db.run(
      `INSERT INTO merch_orders (
         reference, user_id, merch_id, event_id, buyer_name, buyer_email, buyer_phone,
         selected_variant, selected_size, quantity, unit_price_ngn, service_fee_ngn, total_ngn,
         delivery_method, delivery_address, payment_status, payment_channel
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_transfer', 'bank_transfer')`,
      reference,
      user?.id ?? null,
      merch.id,
      merch.event_id,
      buyerName,
      buyerEmail,
      buyerPhone,
      selectedVariant,
      selectedSize,
      quantity,
      unitPriceNgn,
      serviceFeeNgn,
      totalNgn,
      deliveryMethod,
      deliveryMethod === "delivery" ? deliveryAddress : ""
    );

    return NextResponse.json({
      mode: "bank_transfer",
      reference,
      authorizationUrl: `/checkout/verify?reference=${encodeURIComponent(reference)}&mode=bank_transfer`,
    });
  } catch (error) {
    console.error("POST /api/merch/checkout error:", error);
    return NextResponse.json({ error: "Could not initialize merch checkout." }, { status: 500 });
  }
}
