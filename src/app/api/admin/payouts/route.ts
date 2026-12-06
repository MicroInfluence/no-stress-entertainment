import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, toPlain } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Admin privileges required." }, { status: 403 });
    }

    const body = await req.json();
    const payoutId = Number(body.payout_id);
    const action = body.action === "decline" ? "decline" : "approve";

    if (!payoutId) {
      return NextResponse.json({ error: "payout_id is required." }, { status: 400 });
    }

    const db = await getDb();
    const row = await db.first<Record<string, unknown>>(
      "SELECT * FROM payouts WHERE id = ?",
      payoutId
    );
    if (!row) {
      return NextResponse.json({ error: "Payout request not found." }, { status: 404 });
    }
    const payout = toPlain<{ id: number; reference: string; status: string }>(row);

    if (payout.status === "paid") {
      return NextResponse.json(
        { error: "This payout has already been marked as paid." },
        { status: 409 }
      );
    }

    const nextStatus = action === "approve" ? "paid" : "declined";
    await db.run("UPDATE payouts SET status = ? WHERE id = ?", nextStatus, payout.id);

    return NextResponse.json({
      ok: true,
      status: nextStatus,
      message:
        action === "approve"
          ? `Payout ${payout.reference} marked as Paid.`
          : `Payout ${payout.reference} declined. Funds returned to organizer's available balance.`,
    });
  } catch (error) {
    console.error("POST /api/admin/payouts error:", error);
    return NextResponse.json({ error: "Could not update payout status." }, { status: 500 });
  }
}
