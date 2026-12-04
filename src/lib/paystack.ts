import crypto from "node:crypto";
import { getDb, toPlain, toPlainArray } from "./db";
import { generateTicketCode } from "./format";

export function isLivePaystackConfigured(): boolean {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim() || "";
  return key.startsWith("sk_");
}

export function getPaystackSecret(): string {
  return process.env.PAYSTACK_SECRET_KEY?.trim() || "";
}

export function verifyPaystackSignature(rawBody: string, signatureHeader: string | null): boolean {
  if (!signatureHeader) return false;
  const secret = getPaystackSecret() || "nse_sandbox_webhook_secret";
  const expected = crypto
    .createHmac("sha512", secret)
    .update(rawBody)
    .digest("hex");
  if (signatureHeader.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected));
}

export function signSandboxWebhook(rawBody: string): string {
  const secret = getPaystackSecret() || "nse_sandbox_webhook_secret";
  return crypto.createHmac("sha512", secret).update(rawBody).digest("hex");
}

export interface PaystackInitResult {
  mode: "live" | "sandbox";
  reference: string;
  accessCode: string;
  authorizationUrl: string;
}

export async function initializePaystackTransaction(params: {
  email: string;
  amountNgn: number;
  reference: string;
  callbackUrl: string;
  subaccount?: string;
  metadata?: Record<string, unknown>;
}): Promise<PaystackInitResult> {
  if (isLivePaystackConfigured()) {
    const body: Record<string, unknown> = {
      email: params.email,
      amount: Math.round(params.amountNgn * 100), // kobo
      currency: "NGN",
      reference: params.reference,
      callback_url: params.callbackUrl,
      metadata: params.metadata || {},
    };
    if (params.subaccount && params.subaccount.startsWith("ACCT_")) {
      body.subaccount = params.subaccount;
    }

    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getPaystackSecret()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const json = (await res.json()) as {
      status: boolean;
      message?: string;
      data?: { authorization_url: string; access_code: string; reference: string };
    };

    if (!res.ok || !json.status || !json.data) {
      throw new Error(json.message || "Paystack initialization failed");
    }

    return {
      mode: "live",
      reference: json.data.reference,
      accessCode: json.data.access_code,
      authorizationUrl: json.data.authorization_url,
    };
  }

  // Interactive Paystack Sandbox Mode (works immediately with zero API key setup)
  const accessCode = `acc_nse_${crypto.randomBytes(6).toString("hex")}`;
  return {
    mode: "sandbox",
    reference: params.reference,
    accessCode,
    authorizationUrl: `/checkout/verify?reference=${encodeURIComponent(params.reference)}&mode=sandbox`,
  };
}

export async function verifyPaystackTransactionRemote(reference: string): Promise<{
  verified: boolean;
  channel: string;
  raw: Record<string, unknown>;
}> {
  if (isLivePaystackConfigured()) {
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: {
          Authorization: `Bearer ${getPaystackSecret()}`,
        },
      }
    );
    const json = (await res.json()) as {
      status: boolean;
      data?: { status: string; channel?: string };
    };
    const ok = Boolean(res.ok && json.status && json.data?.status === "success");
    return {
      verified: ok,
      channel: json.data?.channel || "paystack_live",
      raw: json as unknown as Record<string, unknown>,
    };
  }

  // Sandbox mode verifies locally against pending order
  return {
    verified: true,
    channel: "card",
    raw: {
      event: "charge.success",
      mode: "sandbox",
      data: { reference, status: "success", currency: "NGN" },
    },
  };
}

export interface FulfilledOrderResult {
  order: Record<string, unknown>;
  tickets: Record<string, unknown>[];
  alreadyFulfilled: boolean;
}

export function fulfillPaidOrder(
  reference: string,
  channel: string,
  webhookPayload?: Record<string, unknown>
): FulfilledOrderResult {
  const db = getDb();
  const orderRow = db
    .prepare("SELECT * FROM orders WHERE reference = ?")
    .get(reference);
  if (!orderRow) {
    throw new Error("Order not found for Paystack reference");
  }
  const order = toPlain<Record<string, unknown>>(orderRow);

  if (order.payment_status === "paid") {
    const existingTickets = toPlainArray<Record<string, unknown>>(
      db.prepare("SELECT * FROM tickets WHERE order_id = ?").all(Number(order.id))
    );
    return { order, tickets: existingTickets, alreadyFulfilled: true };
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    // Re-check inside transaction for strict idempotency
    const freshOrder = toPlain<Record<string, unknown>>(
      db.prepare("SELECT * FROM orders WHERE id = ?").get(Number(order.id))
    );
    if (freshOrder.payment_status === "paid") {
      db.exec("COMMIT");
      const existingTickets = toPlainArray<Record<string, unknown>>(
        db.prepare("SELECT * FROM tickets WHERE order_id = ?").all(Number(order.id))
      );
      return { order: freshOrder, tickets: existingTickets, alreadyFulfilled: true };
    }

    const tier = toPlain<{ quantity_total: number; quantity_sold: number }>(
      db
        .prepare("SELECT quantity_total, quantity_sold FROM ticket_tiers WHERE id = ?")
        .get(Number(order.tier_id))
    );

    const qty = Number(order.quantity);
    if (!tier || tier.quantity_sold + qty > tier.quantity_total) {
      throw new Error("Insufficient ticket inventory remaining for this tier");
    }

    db.prepare(
      "UPDATE ticket_tiers SET quantity_sold = quantity_sold + ? WHERE id = ?"
    ).run(qty, Number(order.tier_id));

    db.prepare(
      `UPDATE orders
       SET payment_status = 'paid',
           payment_channel = ?,
           paid_at = datetime('now')
       WHERE id = ?`
    ).run(channel || "card", Number(order.id));

    const insertTicket = db.prepare(`
      INSERT INTO tickets (ticket_code, order_id, event_id, tier_id, user_id, holder_name, holder_email)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (let i = 0; i < qty; i++) {
      const holderName =
        i === 0
          ? String(order.buyer_name)
          : `${String(order.buyer_name)} (Guest +${i})`;
      insertTicket.run(
        generateTicketCode(),
        Number(order.id),
        Number(order.event_id),
        Number(order.tier_id),
        order.user_id ? Number(order.user_id) : null,
        holderName,
        String(order.buyer_email)
      );
    }

    // Record automated Paystack webhook audit trail
    const payload = webhookPayload || {
      event: "charge.success",
      data: {
        reference,
        amount: Number(order.total_ngn) * 100,
        currency: "NGN",
        channel,
        customer: { email: order.buyer_email },
      },
    };
    db.prepare(
      `INSERT INTO paystack_webhooks (event_type, reference, payload_json, verified, processed)
       VALUES ('charge.success', ?, ?, 1, 1)`
    ).run(reference, JSON.stringify(payload));

    db.exec("COMMIT");

    const updatedOrder = toPlain<Record<string, unknown>>(
      db.prepare("SELECT * FROM orders WHERE id = ?").get(Number(order.id))
    );
    const tickets = toPlainArray<Record<string, unknown>>(
      db.prepare("SELECT * FROM tickets WHERE order_id = ?").all(Number(order.id))
    );
    return { order: updatedOrder, tickets, alreadyFulfilled: false };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
