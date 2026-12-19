import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, toPlain } from "@/lib/db";
import { cleanText } from "@/lib/sanitize";

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json({ error: "Organizer or Admin privileges required." }, { status: 403 });
    }

    const body = await req.json();
    const reference = cleanText(body.reference, 64);
    const fulfilled = body.fulfilled ? 1 : 0;

    if (!reference) {
      return NextResponse.json({ error: "Order reference is required." }, { status: 400 });
    }

    const db = await getDb();
    const row = await db.first<Record<string, unknown>>(
      `SELECT mo.id, mo.payment_status, e.organizer_id
       FROM merch_orders mo
       JOIN events e ON e.id = mo.event_id
       WHERE UPPER(mo.reference) = UPPER(?)`,
      reference
    );
    if (!row) {
      return NextResponse.json({ error: "Merch order not found." }, { status: 404 });
    }
    const order = toPlain<Record<string, unknown>>(row);

    if (user.role !== "admin" && Number(order.organizer_id) !== user.id) {
      return NextResponse.json(
        { error: "You do not have permission to fulfill this merch order." },
        { status: 403 }
      );
    }

    if (String(order.payment_status) !== "paid") {
      return NextResponse.json(
        { error: "Only verified paid merch orders can be marked fulfilled." },
        { status: 400 }
      );
    }

    await db.run(
      "UPDATE merch_orders SET fulfilled = ? WHERE id = ?",
      fulfilled,
      Number(order.id)
    );

    return NextResponse.json({
      ok: true,
      fulfilled,
      message: fulfilled ? "Merch order marked as picked up / delivered." : "Merch fulfillment status reset.",
    });
  } catch (error) {
    console.error("PATCH /api/merch/orders error:", error);
    return NextResponse.json({ error: "Could not update merch order." }, { status: 500 });
  }
}
