import { NextResponse } from "next/server";
import { getDb, toPlainArray } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isLivePaystackConfigured } from "@/lib/paystack";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Admin privileges required." }, { status: 403 });
    }

    const db = await getDb();

    const events = toPlainArray<Record<string, unknown>>(
      await db.all(
        `SELECT e.*, u.name as organizer_name, u.organization_name,
                (SELECT COALESCE(SUM(quantity_sold), 0) FROM ticket_tiers WHERE event_id = e.id) as total_sold,
                (SELECT COALESCE(SUM(quantity_total), 0) FROM ticket_tiers WHERE event_id = e.id) as total_capacity,
                (SELECT COALESCE(SUM(quantity_sold * price_ngn), 0) FROM ticket_tiers WHERE event_id = e.id) as gross_revenue_ngn
         FROM events e
         JOIN users u ON u.id = e.organizer_id
         ORDER BY e.created_at DESC`
      )
    );

    const organizers = toPlainArray<Record<string, unknown>>(
      await db.all(
        `SELECT id, name, email, phone, organization_name, verified, paystack_subaccount_code, bank_name, created_at,
                (SELECT COUNT(*) FROM events WHERE organizer_id = users.id) as event_count
         FROM users
         WHERE role = 'organizer'
         ORDER BY created_at DESC`
      )
    );

    const orders = toPlainArray<Record<string, unknown>>(
      await db.all(
        `SELECT o.*, e.title as event_title, tt.name as tier_name
         FROM orders o
         JOIN events e ON e.id = o.event_id
         JOIN ticket_tiers tt ON tt.id = o.tier_id
         ORDER BY o.created_at DESC
         LIMIT 50`
      )
    );

    const webhooks = toPlainArray<Record<string, unknown>>(
      await db.all("SELECT * FROM paystack_webhooks ORDER BY received_at DESC LIMIT 30")
    );

    const subscribers = toPlainArray<Record<string, unknown>>(
      await db.all("SELECT * FROM newsletter_subscribers ORDER BY created_at DESC")
    );

    const campaigns = toPlainArray<Record<string, unknown>>(
      await db.all("SELECT * FROM newsletter_campaigns ORDER BY sent_at DESC")
    );

    const messages = toPlainArray<Record<string, unknown>>(
      await db.all("SELECT * FROM contact_messages ORDER BY created_at DESC")
    );

    const payouts = toPlainArray<Record<string, unknown>>(
      await db.all(
        `SELECT p.*, u.name as organizer_name, u.organization_name, u.email as organizer_email, u.phone as organizer_phone
         FROM payouts p
         JOIN users u ON u.id = p.organizer_id
         ORDER BY CASE WHEN p.status = 'pending' THEN 0 ELSE 1 END, p.created_at DESC`
      )
    );

    const userCount = Number(((await db.first<{ c: number }>("SELECT COUNT(*) as c FROM users"))?.c) ?? 0);
    const ticketCount = Number(((await db.first<{ c: number }>("SELECT COUNT(*) as c FROM tickets"))?.c) ?? 0);

    const catalogGmv = events.reduce((s, e) => s + Number(e.gross_revenue_ngn || 0), 0);
    const paidOrderFees = orders
      .filter((o) => o.payment_status === "paid")
      .reduce((s, o) => s + Number(o.service_fee_ngn || 0), 0);
    const estimatedPlatformFees = Math.max(paidOrderFees, Math.round(catalogGmv * 0.05));

    const pendingReviews = events.filter(
      (e) =>
        e.status === "pending" ||
        (typeof e.pending_changes_json === "string" && e.pending_changes_json.trim().length > 0)
    ).length;

    const pendingTransfers = orders.filter(
      (o) =>
        o.payment_status === "awaiting_verification" ||
        o.payment_status === "pending_transfer"
    ).length;

    const pendingPayouts = payouts.filter((p) => String(p.status) === "pending").length;

    return NextResponse.json({
      paystackLiveMode: isLivePaystackConfigured(),
      kpis: {
        platformGmvNgn: catalogGmv,
        platformFeesNgn: estimatedPlatformFees,
        totalUsers: userCount,
        totalTicketsIssued: ticketCount,
        activeSubscribers: subscribers.filter((s) => s.status === "active").length,
        unreadMessages: messages.filter((m) => m.status === "unread").length,
        pendingReviews,
        pendingTransfers,
        pendingPayouts,
      },
      events,
      organizers,
      orders,
      payouts,
      webhooks,
      subscribers,
      campaigns,
      messages,
    });
  } catch (error) {
    console.error("Admin overview error:", error);
    return NextResponse.json({ error: "Failed to load admin dashboard." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin privileges required." }, { status: 403 });
  }
  const body = await req.json();
  const organizerId = Number(body.organizer_id);
  const verified = body.verified ? 1 : 0;

  if (!organizerId) {
    return NextResponse.json({ error: "organizer_id required." }, { status: 400 });
  }

  const db = await getDb();
  await db.run(
    "UPDATE users SET verified = ? WHERE id = ? AND role = 'organizer'",
    verified,
    organizerId
  );
  return NextResponse.json({ ok: true });
}
