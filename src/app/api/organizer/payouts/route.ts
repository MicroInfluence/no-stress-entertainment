import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { formatNaira } from "@/lib/format";
import { sendAdminPayoutAlertEmail } from "@/lib/email";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { cleanText } from "@/lib/sanitize";

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json({ error: "Organizer access required." }, { status: 403 });
    }
    const body = await req.json();
    const bankName = cleanText(body.bank_name, 100);
    const accountNumber = String(body.account_number || "").replace(/\D/g, "");
    const subaccount = cleanText(body.paystack_subaccount_code, 80);

    if (!bankName || bankName.length < 2) {
      return NextResponse.json(
        { error: "Enter a valid bank name." },
        { status: 400 }
      );
    }

    if (accountNumber.length !== 10) {
      return NextResponse.json(
        { error: "Account number must be exactly 10 digits." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const subCode = subaccount || `ACCT_nse_${user.id}_${accountNumber.slice(-4)}`;
    await db.run(
      `UPDATE users SET bank_name = ?, account_number = ?, paystack_subaccount_code = ? WHERE id = ?`,
      bankName,
      accountNumber,
      subCode,
      user.id
    );

    return NextResponse.json({ ok: true, bank_name: bankName, account_number: accountNumber, paystack_subaccount_code: subCode });
  } catch (error) {
    console.error("PATCH /api/organizer/payouts error:", error);
    return NextResponse.json({ error: "Could not save settlement bank details." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json({ error: "Organizer access required." }, { status: 403 });
    }

    const db = await getDb();
    const ip = getClientIp(req);
    const limit = await checkRateLimit(db, `payout:${user.id}:${ip}`, 5, 15 * 60);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Too many payout requests. Please wait before trying again."
      );
    }

    const body = await req.json();
    const amountNgn = Math.round(Number(body.amount_ngn) || 0);
    if (amountNgn < 5000) {
      return NextResponse.json(
        { error: "Minimum payout request is ₦5,000." },
        { status: 400 }
      );
    }
    if (!user.bank_name || !user.account_number) {
      return NextResponse.json(
        { error: "Save your settlement bank details first." },
        { status: 400 }
      );
    }

    // Recompute live net available balance from DB (deducting both paid and pending requests)
    const revRow = await db.first<{ gross: number }>(
      `SELECT COALESCE(SUM(tt.quantity_sold * tt.price_ngn), 0) AS gross
       FROM ticket_tiers tt
       JOIN events e ON e.id = tt.event_id
       WHERE e.organizer_id = ?`,
      user.id
    );
    const claimedRow = await db.first<{ total_claimed: number }>(
      `SELECT COALESCE(SUM(amount_ngn), 0) AS total_claimed
       FROM payouts
       WHERE organizer_id = ? AND status IN ('pending', 'paid')`,
      user.id
    );

    const grossRevenue = Number(revRow?.gross || 0);
    const totalClaimed = Number(claimedRow?.total_claimed || 0);
    const availableBalance = Math.max(0, Math.round(grossRevenue * 0.95) - totalClaimed);

    if (amountNgn > availableBalance) {
      return NextResponse.json(
        {
          error:
            availableBalance <= 0
              ? "Your available balance is ₦0. Sell paid tickets before requesting a payout."
              : `Requested amount (${formatNaira(amountNgn)}) exceeds your available balance of ${formatNaira(availableBalance)}.`,
        },
        { status: 400 }
      );
    }

    const ref = `NSE-PAYOUT-${Date.now().toString(36).toUpperCase()}`;
    await db.run(
      `INSERT INTO payouts (organizer_id, amount_ngn, bank_name, account_number, reference, status)
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      user.id,
      amountNgn,
      user.bank_name,
      user.account_number,
      ref
    );

    await sendAdminPayoutAlertEmail({
      reference: ref,
      amountNgn,
      organizerName: user.organization_name || user.name,
      organizerEmail: user.email,
      bankName: user.bank_name,
      accountNumber: user.account_number,
    });

    return NextResponse.json(
      {
        ok: true,
        reference: ref,
        status: "pending",
        remainingBalanceNgn: Math.max(0, availableBalance - amountNgn),
        message: `Payout request ${ref} submitted for Admin review.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/organizer/payouts error:", error);
    return NextResponse.json({ error: "Could not submit payout request." }, { status: 500 });
  }
}
