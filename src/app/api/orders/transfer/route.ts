import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb, getMediaBucket, toPlain, toPlainArray } from "@/lib/db";
import { BANK_TRANSFER_ACCOUNTS } from "@/lib/bank-accounts";
import { generateTicketQrDataUrl } from "@/lib/qr";
import { sendAdminTransferAlertEmail } from "@/lib/email";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { cleanText, verifyUploadedFileBytes } from "@/lib/sanitize";
import { parseMerchRow } from "@/lib/merch";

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
      const merchOrderRow = await db.first<Record<string, unknown>>(
        "SELECT * FROM merch_orders WHERE UPPER(reference) = UPPER(?)",
        reference
      );
      if (!merchOrderRow) {
        return NextResponse.json({ error: "Order not found for this reference." }, { status: 404 });
      }
      const merchOrder = toPlain<Record<string, unknown>>(merchOrderRow);
      const eventRow = await db.first<Record<string, unknown>>(
        "SELECT title, slug, venue, city, event_date, doors_open, cover_image FROM events WHERE id = ?",
        Number(merchOrder.event_id)
      );
      const merchItemRow = await db.first<Record<string, unknown>>(
        "SELECT * FROM merch_items WHERE id = ?",
        Number(merchOrder.merch_id)
      );
      const eventInfo = eventRow ? toPlain<Record<string, unknown>>(eventRow) : {};
      const parsedMerch = merchItemRow ? parseMerchRow(toPlain<Record<string, unknown>>(merchItemRow)) : null;

      return NextResponse.json({
        ok: true,
        orderType: "merch",
        order: merchOrder,
        event: eventInfo,
        tier: {
          name: parsedMerch?.title || "Event Merch",
          price_ngn: Number(merchOrder.unit_price_ngn || 0),
        },
        merch: parsedMerch,
        tickets: [],
        bankAccounts: BANK_TRANSFER_ACCOUNTS,
      });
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
      orderType: "ticket",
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
    const reference = cleanText(form.get("reference"), 64);
    const transferBank = cleanText(form.get("transfer_bank"), 80);
    const senderName = cleanText(form.get("transfer_sender_name"), 120);
    const transferNote = cleanText(form.get("transfer_note"), 300);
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

    const merchOrderRow = !orderRow
      ? await db.first<Record<string, unknown>>(
          `SELECT mo.id, mo.reference, mo.payment_status, mo.buyer_name, mo.buyer_email, mo.buyer_phone,
                  mo.quantity, mo.total_ngn, mo.selected_variant, mo.selected_size,
                  e.title AS event_title, m.title AS merch_title
           FROM merch_orders mo
           JOIN events e ON e.id = mo.event_id
           JOIN merch_items m ON m.id = mo.merch_id
           WHERE UPPER(mo.reference) = UPPER(?)`,
          reference
        )
      : null;

    const targetRow = orderRow || merchOrderRow;
    const isMerchOrder = Boolean(!orderRow && merchOrderRow);

    if (!targetRow) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (targetRow.payment_status === "paid") {
      return NextResponse.json({
        ok: true,
        payment_status: "paid",
        message: isMerchOrder
          ? "This merch order is already verified and confirmed."
          : "This order is already verified and your QR tickets are ready.",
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

    const arrayBuffer = await receiptFile.arrayBuffer();
    const verified = verifyUploadedFileBytes(new Uint8Array(arrayBuffer), {
      allowPdf: true,
    });
    if (!verified.ok) {
      return NextResponse.json({ error: verified.error }, { status: 400 });
    }

    const safeRef = String(targetRow.reference).replace(/[^A-Za-z0-9-]/g, "");
    const key = `receipts/${safeRef}-${crypto.randomBytes(16).toString("hex")}.${verified.ext}`;

    if (bucket) {
      await bucket.put(key, arrayBuffer, {
        httpMetadata: {
          contentType: verified.contentType,
          cacheControl: "private, no-store",
        },
        customMetadata: {
          orderReference: String(targetRow.reference),
        },
      });
    } else {
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      await db.run(
        `INSERT INTO media_assets (key, content_type, data_base64, uploaded_by)
         VALUES (?, ?, ?, NULL)`,
        key,
        verified.contentType,
        base64
      );
    }

    const receiptUrl = `/api/media/${key}`;

    if (isMerchOrder) {
      await db.run(
        `UPDATE merch_orders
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
        Number(targetRow.id)
      );

      const variantSummary = [
        String(targetRow.merch_title || "Merch"),
        String(targetRow.selected_variant || ""),
        targetRow.selected_size ? `Size ${String(targetRow.selected_size)}` : "",
      ]
        .filter(Boolean)
        .join(" · ");

      await sendAdminTransferAlertEmail({
        orderReference: String(targetRow.reference),
        eventTitle: `[MERCH] ${String(targetRow.event_title || "No Stress Event")}`,
        tierName: variantSummary,
        quantity: Number(targetRow.quantity || 1),
        totalNgn: Number(targetRow.total_ngn || 0),
        buyerName: String(targetRow.buyer_name || senderName),
        buyerEmail: String(targetRow.buyer_email || ""),
        buyerPhone: String(targetRow.buyer_phone || ""),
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
          "Receipt uploaded. Once your transfer is verified, you will receive a confirmation email with your merch pickup code.",
      });
    }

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
      Number(targetRow.id)
    );

    // Notify Admin HQ via Resend so they can inspect the receipt and approve
    await sendAdminTransferAlertEmail({
      orderReference: String(targetRow.reference),
      eventTitle: String(targetRow.event_title || "No Stress Event"),
      tierName: String(targetRow.tier_name || "Ticket"),
      quantity: Number(targetRow.quantity || 1),
      totalNgn: Number(targetRow.total_ngn || 0),
      buyerName: String(targetRow.buyer_name || senderName),
      buyerEmail: String(targetRow.buyer_email || ""),
      buyerPhone: String(targetRow.buyer_phone || ""),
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
