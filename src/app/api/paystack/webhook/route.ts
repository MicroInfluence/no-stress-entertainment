import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { fulfillPaidOrder, verifyPaystackSignature } from "@/lib/paystack";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-paystack-signature");

    if (!verifyPaystackSignature(rawBody, signature)) {
      return NextResponse.json(
        { error: "Invalid Paystack HMAC-SHA512 signature." },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody) as {
      event?: string;
      data?: { reference?: string; channel?: string };
    };

    const eventType = payload.event || "unknown";
    const reference = payload.data?.reference || "";

    if (eventType === "charge.success" && reference) {
      await fulfillPaidOrder(reference, payload.data?.channel || "paystack_webhook", payload);
      return NextResponse.json({ received: true, processed: true });
    }

    const db = await getDb();
    await db.run(
      `INSERT INTO paystack_webhooks (event_type, reference, payload_json, verified, processed)
       VALUES (?, ?, ?, 1, 0)`,
      eventType,
      reference || "N/A",
      rawBody
    );

    return NextResponse.json({ received: true, processed: false });
  } catch (error) {
    console.error("Paystack webhook error:", error);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
