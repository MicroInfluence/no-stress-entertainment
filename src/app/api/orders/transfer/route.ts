import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb, getMediaBucket, toPlain, toPlainArray } from "@/lib/db";
import { BANK_TRANSFER_ACCOUNTS } from "@/lib/bank-accounts";
import { generateTicketQrDataUrl } from "@/lib/qr";
import { sendAdminTransferAlertEmail } from "@/lib/email";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

const ALLOWED_RECEIPT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
]);
const MAX_R2_BYTES = 5 * 1024 * 1024;
const MAX_D1_BYTES = 1.5 * 1024 * 1024;

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const reference = String(searchParams.get("reference") || "").trim();
    if (!reference) {
      return NextResponse.json({ error: "Order reference is required." }, { status: 400 });
    }

    const db = await getDb();
    const orderRow = await db.first<Record<string, unknown>>(
      "SELECT * FROM orders WHERE UPPER(reference) = UPPER(?)",
      reference
    );
    if (!orderRow) {
      return NextResponse.json({ error: "Order not found for this reference." }, { status: 404 });
    }
    const order = toPlain<Record<string, unknown>>(orderRow);

    const eventRow = await db.first<Record<string, unknown>>(
      "SELECT title, slug, venue, city, event_date, doors_open, cover_image FROM events WHERE id = ?",
      Number(order.event_id)
    );
    const tierRow = await db.first<Record<string, unknown>>(
      "SELECT name, price_ngn FROM ticket_tiers WHERE id = ?",
      Number(order.tier_id)
    );

    const eventInfo = eventRow ? toPlain<Record<string, unknown>>(eventRow) : {};
    const tierInfo = tierRow ? toPlain<Record<string, unknown>>(tierRow) : {};

    let tickets: Record<string, unknown>[] = [];
    if (order.payment_status === "paid") {
      const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
      const proto = req.headers.get("x-forwarded-proto");
      const rawTickets = toPlainArray<Record<string, unknown>>(
        await db.all("SELECT * FROM tickets WHERE order_id = ? ORDER BY id ASC", Number(order.id))
      );
      tickets = await Promise.all(
        rawTickets.map(async (t) => {
          const qrDataUrl = await generateTicketQrDataUrl(String(t.ticket_code), host, proto);
          return { ...t, qr_data_url: qrDataUrl };
        })
      );
    }

    return NextResponse.json({
      ok: true,
      order,
      event: eventInfo,
      tier: tierInfo,
      tickets,
      bankAccounts: BANK_TRANSFER_ACCOUNTS,
    });
  } catch (error) {
    console.error("GET /api/orders/transfer error:", error);
    return NextResponse.json({ error: "Could not load checkout order." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Please upload your bank transfer receipt screenshot or PDF." },
        { status: 400 }
      );
    }

    const form = await req.formData();
    const reference = String(form.get("reference") || "").trim();
    const transferBank = String(form.get("transfer_bank") || "").trim();
    const senderName = String(form.get("transfer_sender_name") || "").trim();
    const transferNote = String(form.get("transfer_note") || "").trim();
    const receiptFile = form.get("receipt");

    if (!reference || !transferBank || !senderName) {
      return NextResponse.json(
        { error: "Select the destination bank and enter the sender account name." },
        { status: 400 }
      );
    }

    if (!(receiptFile instanceof File) || receiptFile.size === 0) {
      return NextResponse.json(
        { error: "Transfer receipt upload is required before submitting." },
        { status: 400 }
      );
    }

    if (!ALLOWED_RECEIPT_TYPES.has(receiptFile.type)) {
      return NextResponse.json(
        { error: "Unsupported receipt format. Upload a JPG, PNG, WebP, or PDF receipt." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ip = getClientIp(req);
    const uploadLimit = await checkRateLimit(db, `transfer:ip:${ip}`, 5, 15 * 60);
    if (!uploadLimit.allowed) {
      return rateLimitResponse(
        uploadLimit.retryAfterSeconds,
        "Too many receipt uploads. Please wait before submitting again."
      );
    }

    const orderRow = await db.first<Record<string, unknown>>(
      `SELECT o.id, o.reference, o.payment_status, o.buyer_name, o.buyer_email, o.buyer_phone,
              o.quantity, o.total_ngn, e.title AS event_title, tt.name AS tier_name
       FROM orders o
       JOIN events e ON e.id = o.event_id
       JOIN ticket_tiers tt ON tt.id = o.tier_id
       WHERE UPPER(o.reference) = UPPER(?)`,
      reference
    );
    if (!orderRow) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (orderRow.payment_status === "paid") {
      return NextResponse.json({
        ok: true,
        payment_status: "paid",
        message: "This order is already verified and your QR tickets are ready.",
      });
    }

    const bucket = await getMediaBucket();
    const maxBytes = bucket ? MAX_R2_BYTES : MAX_D1_BYTES;
    if (receiptFile.size > maxBytes) {
      return NextResponse.json(
        {
          error: bucket
            ? "Receipt exceeds 5 MB limit."
            : "Receipt exceeds 1.5 MB limit. Please upload a clear screenshot under 1.5 MB.",
        },
        { status: 400 }
      );
    }

    const ext =
      receiptFile.type === "application/pdf"
        ? "pdf"
        : receiptFile.type.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
    const safeRef = String(orderRow.reference).replace(/[^A-Za-z0-9-]/g, "");
    const key = `receipts/${safeRef}-${crypto.randomBytes(5).toString("hex")}.${ext}`;
    const arrayBuffer = await receiptFile.arrayBuffer();

    if (bucket) {
      await bucket.put(key, arrayBuffer, {
        httpMetadata: {
          contentType: receiptFile.type,
          cacheControl: "public, max-age=31536000, immutable",
        },
        customMetadata: {
          orderReference: String(orderRow.reference),
        },
      });
    } else {
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      await db.run(
        `INSERT INTO media_assets (key, content_type, data_base64, uploaded_by)
         VALUES (?, ?, ?, NULL)`,
        key,
        receiptFile.type,
        base64
      );
    }

    const receiptUrl = `/api/media/${key}`;

    await db.run(
      `UPDATE orders
       SET payment_status = 'awaiting_verification',
           payment_channel = 'bank_transfer',
           transfer_bank = ?,
           transfer_sender_name = ?,
           transfer_note = ?,
           transfer_receipt_url = ?
       WHERE id = ?`,
      transferBank,
      senderName,
      transferNote,
      receiptUrl,
      Number(orderRow.id)
    );

    // Notify Admin HQ via Resend so they can inspect the receipt and approve
    await sendAdminTransferAlertEmail({
      orderReference: String(orderRow.reference),
      eventTitle: String(orderRow.event_title || "No Stress Event"),
      tierName: String(orderRow.tier_name || "Ticket"),
      quantity: Number(orderRow.quantity || 1),
      totalNgn: Number(orderRow.total_ngn || 0),
      buyerName: String(orderRow.buyer_name || senderName),
      buyerEmail: String(orderRow.buyer_email || ""),
      buyerPhone: String(orderRow.buyer_phone || ""),
      transferBank,
      senderName,
      transferNote,
      receiptPath: receiptUrl,
    });

    return NextResponse.json({
      ok: true,
      payment_status: "awaiting_verification",
      receiptUrl,
      message:
        "Receipt uploaded. No need to worry, once your transfer is verified you will receive a confirmation email with your QR gate passes.",
    });
  } catch (error) {
    console.error("POST /api/orders/transfer error:", error);
    return NextResponse.json({ error: "Could not submit transfer receipt right now." }, { status: 500 });
  }
}
