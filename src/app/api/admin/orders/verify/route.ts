import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, toPlain } from "@/lib/db";
import { fulfillPaidOrder } from "@/lib/paystack";
import { sendTransferDeclinedEmail } from "@/lib/email";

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
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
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
