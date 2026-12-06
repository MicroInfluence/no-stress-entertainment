import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "organizer" && user.role !== "admin")) {
    return NextResponse.json({ error: "Organizer access required." }, { status: 403 });
  }
  const body = await req.json();
  const bankName = String(body.bank_name || "").trim();
  const accountNumber = String(body.account_number || "").trim();
  const subaccount = String(body.paystack_subaccount_code || "").trim();

  if (!bankName || !accountNumber) {
    return NextResponse.json(
      { error: "Bank name and account number are required." },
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

  return NextResponse.json({ ok: true, paystack_subaccount_code: subCode });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "organizer" && user.role !== "admin")) {
    return NextResponse.json({ error: "Organizer access required." }, { status: 403 });
  }

  const body = await req.json();
  const amountNgn = Math.round(Number(body.amount_ngn) || 0);
  if (amountNgn < 5000) {
    return NextResponse.json(
      { error: "Minimum Paystack settlement payout is ₦5,000." },
      { status: 400 }
    );
  }
  if (!user.bank_name || !user.account_number) {
    return NextResponse.json(
      { error: "Save your settlement bank details first." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const ref = `NSE-PAYOUT-${Date.now().toString(36).toUpperCase()}`;
  await db.run(
    `INSERT INTO payouts (organizer_id, amount_ngn, bank_name, account_number, reference, status)
     VALUES (?, ?, ?, ?, ?, 'paid')`,
    user.id,
    amountNgn,
    user.bank_name,
    user.account_number,
    ref
  );

  return NextResponse.json({ ok: true, reference: ref, status: "paid" }, { status: 201 });
}
