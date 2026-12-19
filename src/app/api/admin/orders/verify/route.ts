import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, toPlain } from "@/lib/db";
import { fulfillPaidOrder } from "@/lib/paystack";
import { sendMerchConfirmationEmail, sendTransferDeclinedEmail } from "@/lib/email";
import { generateMerchPickupCode } from "@/lib/format";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json(
        { error: "Admin privileges required to verify bank transfers." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const reference = String(body.reference || "").trim();
    const action = body.action === "decline" ? "decline" : "approve";
    const note = String(body.note || "").trim();

    if (!reference) {
      return NextResponse.json({ error: "Order reference is required." }, { status: 400 });
    }

    const db = await getDb();
    const orderRow = await db.first<Record<string, unknown>>(
      "SELECT * FROM orders WHERE UPPER(reference) = UPPER(?)",
      reference
    );

    if (!orderRow) {
      // Check merch_orders table
      const merchOrderRow = await db.first<Record<string, unknown>>(
        `SELECT mo.*, m.title AS merch_title, m.fulfillment_note,
                e.title AS event_title, e.event_date, e.venue, e.city
         FROM merch_orders mo
         JOIN merch_items m ON m.id = mo.merch_id
         JOIN events e ON e.id = mo.event_id
         WHERE UPPER(mo.reference) = UPPER(?)`,
        reference
      );
      if (!merchOrderRow) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      const merchOrder = toPlain<Record<string, unknown>>(merchOrderRow);

      if (action === "decline") {
        if (merchOrder.payment_status === "paid") {
          return NextResponse.json({ error: "Paid merch orders cannot be declined." }, { status: 409 });
        }
        const declineReason =
          note || "Transfer could not be matched. Please check receipt or contact concierge.";
        await db.run(
          "UPDATE merch_orders SET payment_status = 'declined', transfer_note = ? WHERE id = ?",
          declineReason,
          Number(merchOrder.id)
        );
        if (merchOrder.buyer_email) {
          await sendTransferDeclinedEmail({
            buyerName: String(merchOrder.buyer_name || "Guest"),
            buyerEmail: String(merchOrder.buyer_email),
            orderReference: String(merchOrder.reference),
            eventTitle: `${String(merchOrder.merch_title || "Merch")} (${String(merchOrder.event_title || "Event")})`,
            totalNgn: Number(merchOrder.total_ngn || 0),
            reason: declineReason,
          });
        }
        return NextResponse.json({
          ok: true,
          status: "declined",
          orderType: "merch",
          message: `Merch order ${merchOrder.reference} marked as declined.`,
        });
      }

      if (merchOrder.payment_status === "paid") {
        return NextResponse.json({
          ok: true,
          status: "paid",
          orderType: "merch",
          pickupCode: String(merchOrder.pickup_code || ""),
          message: `Merch order ${merchOrder.reference} is already verified.`,
        });
      }

      const pickupCode = String(merchOrder.pickup_code || "").trim() || generateMerchPickupCode();
      const channelLabel = merchOrder.transfer_bank
        ? `bank_transfer (${String(merchOrder.transfer_bank)})`
        : "bank_transfer";

      const claimMerch = await db.run(
        `UPDATE merch_orders
         SET payment_status = 'paid',
             payment_channel = ?,
             pickup_code = ?,
             paid_at = datetime('now')
         WHERE id = ? AND payment_status != 'paid'`,
        channelLabel,
        pickupCode,
        Number(merchOrder.id)
      );

      if (claimMerch.changes === 0) {
        return NextResponse.json({
          ok: true,
          status: "paid",
          orderType: "merch",
          pickupCode,
          message: `Merch order ${merchOrder.reference} is already verified.`,
        });
      }

      const qty = Math.max(1, Number(merchOrder.quantity || 1));
      const reserveStock = await db.run(
        `UPDATE merch_items
         SET stock_sold = stock_sold + ?
         WHERE id = ? AND stock_sold + ? <= stock_total`,
        qty,
        Number(merchOrder.merch_id),
        qty
      );

      if (reserveStock.changes === 0) {
        await db.run(
          "UPDATE merch_orders SET payment_status = 'awaiting_verification', pickup_code = '', paid_at = NULL WHERE id = ?",
          Number(merchOrder.id)
        );
        return NextResponse.json(
          { error: "Insufficient merch stock remaining to approve this order." },
          { status: 409 }
        );
      }

      await db.run(
        `INSERT INTO paystack_webhooks (event_type, reference, payload_json, verified, processed)
         VALUES ('merch_transfer.verified', ?, ?, 1, 1)`,
        String(merchOrder.reference),
        JSON.stringify({
          event: "merch_transfer.verified",
          data: {
            reference: merchOrder.reference,
            pickup_code: pickupCode,
            amount: Number(merchOrder.total_ngn) * 100,
            currency: "NGN",
            channel: channelLabel,
            verified_by: user.email,
          },
        })
      );

      try {
        if (merchOrder.buyer_email) {
          await sendMerchConfirmationEmail({
            buyerName: String(merchOrder.buyer_name || "Guest"),
            buyerEmail: String(merchOrder.buyer_email),
            orderReference: String(merchOrder.reference),
            pickupCode,
            merchTitle: String(merchOrder.merch_title || "Event Merch"),
            eventTitle: String(merchOrder.event_title || "No Stress Event"),
            eventDate: String(merchOrder.event_date || ""),
            venue: String(merchOrder.venue || ""),
            city: String(merchOrder.city || ""),
            selectedVariant: String(merchOrder.selected_variant || ""),
            selectedSize: String(merchOrder.selected_size || ""),
            quantity: qty,
            totalNgn: Number(merchOrder.total_ngn || 0),
            deliveryMethod: String(merchOrder.delivery_method || "venue_pickup"),
            deliveryAddress: String(merchOrder.delivery_address || ""),
            fulfillmentNote: String(merchOrder.fulfillment_note || ""),
          });
        }
      } catch (emailErr) {
        console.error("Non-blocking merch email send error:", emailErr);
      }

      return NextResponse.json({
        ok: true,
        status: "paid",
        orderType: "merch",
        pickupCode,
        message: `Verified merch order ${merchOrder.reference} (Pickup Code: ${pickupCode}).`,
      });
    }

    const order = toPlain<Record<string, unknown>>(orderRow);

    if (action === "decline") {
      if (order.payment_status === "paid") {
        return NextResponse.json(
          { error: "Paid orders cannot be declined." },
          { status: 409 }
        );
      }
      const declineReason =
        note || "Transfer could not be matched. Please check receipt or contact concierge.";
      await db.run(
        "UPDATE orders SET payment_status = 'declined', transfer_note = ? WHERE id = ?",
        declineReason,
        Number(order.id)
      );

      const evRow = await db.first<{ title: string }>(
        "SELECT title FROM events WHERE id = ?",
        Number(order.event_id)
      );
      if (order.buyer_email) {
        await sendTransferDeclinedEmail({
          buyerName: String(order.buyer_name || "Guest"),
          buyerEmail: String(order.buyer_email),
          orderReference: String(order.reference),
          eventTitle: String(evRow?.title || "No Stress Event"),
          totalNgn: Number(order.total_ngn || 0),
          reason: declineReason,
        });
      }

      return NextResponse.json({
        ok: true,
        status: "declined",
        message: `Order ${order.reference} marked as declined.`,
      });
    }

    // Approve bank transfer & atomically mint serialized QR tickets
    const channelLabel = order.transfer_bank
      ? `bank_transfer (${String(order.transfer_bank)})`
      : "bank_transfer";

    const fulfilled = await fulfillPaidOrder(String(order.reference), channelLabel, {
      event: "bank_transfer.verified",
      data: {
        reference: order.reference,
        amount: Number(order.total_ngn) * 100,
        currency: "NGN",
        channel: channelLabel,
        verified_by: user.email,
        sender_name: order.transfer_sender_name || order.buyer_name,
      },
    });

    return NextResponse.json({
      ok: true,
      status: "paid",
      ticketsIssued: fulfilled.tickets.length,
      message: `Verified ${order.reference} and issued ${fulfilled.tickets.length} QR pass(es).`,
    });
  } catch (error) {
    console.error("POST /api/admin/orders/verify error:", error);
    const message = error instanceof Error ? error.message : "Could not verify transfer.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
