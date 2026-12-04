import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { signSandboxWebhook } from "@/lib/paystack";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const origin =
    req.headers.get("origin") ||
    process.env.APP_URL ||
    "http://localhost:3000";

  const samplePayload = JSON.stringify({
    event: "transfer.success",
    data: {
      reference: `NSE-WH-TEST-${Date.now().toString(36).toUpperCase()}`,
      amount: 1500000,
      currency: "NGN",
      status: "success",
      note: "Automated HMAC-SHA512 webhook diagnostic ping",
    },
  });

  const signature = signSandboxWebhook(samplePayload);

  const webhookRes = await fetch(`${origin}/api/paystack/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-paystack-signature": signature,
    },
    body: samplePayload,
  });

  const json = await webhookRes.json();
  return NextResponse.json({
    ok: webhookRes.ok,
    webhookResponse: json,
    signaturePreview: `${signature.slice(0, 18)}...`,
  });
}
