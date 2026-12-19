import { NextResponse } from "next/server";
import { getDb, toPlainArray } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { parseMerchRow } from "@/lib/merch";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json({ error: "Organizer access required." }, { status: 403 });
    }

    const db = await getDb();
    const isAdmin = user.role === "admin";

    const events = toPlainArray<Record<string, unknown>>(
      isAdmin
        ? await db.all(
            `SELECT e.*,
                    (SELECT COALESCE(SUM(quantity_total), 0) FROM ticket_tiers WHERE event_id = e.id) as total_capacity,
                    (SELECT COALESCE(SUM(quantity_sold), 0) FROM ticket_tiers WHERE event_id = e.id) as total_sold,
                    (SELECT COALESCE(SUM(quantity_sold * price_ngn), 0) FROM ticket_tiers WHERE event_id = e.id) as gross_revenue_ngn
             FROM events e
             ORDER BY e.created_at DESC`
          )
        : await db.all(
            `SELECT e.*,
                    (SELECT COALESCE(SUM(quantity_total), 0) FROM ticket_tiers WHERE event_id = e.id) as total_capacity,
                    (SELECT COALESCE(SUM(quantity_sold), 0) FROM ticket_tiers WHERE event_id = e.id) as total_sold,
                    (SELECT COALESCE(SUM(quantity_sold * price_ngn), 0) FROM ticket_tiers WHERE event_id = e.id) as gross_revenue_ngn
             FROM events e
             WHERE e.organizer_id = ?
             ORDER BY e.created_at DESC`,
            user.id
          )
    );

    const attendees = toPlainArray<Record<string, unknown>>(
      isAdmin
        ? await db.all(
            `SELECT t.id, t.ticket_code, t.holder_name, t.holder_email, t.checked_in, t.checked_in_at, t.created_at,
                    e.title as event_title, tt.name as tier_name, tt.price_ngn
             FROM tickets t
             JOIN events e ON e.id = t.event_id
             JOIN ticket_tiers tt ON tt.id = t.tier_id
             ORDER BY t.created_at DESC
             LIMIT 100`
          )
        : await db.all(
            `SELECT t.id, t.ticket_code, t.holder_name, t.holder_email, t.checked_in, t.checked_in_at, t.created_at,
                    e.title as event_title, tt.name as tier_name, tt.price_ngn
             FROM tickets t
             JOIN events e ON e.id = t.event_id
             JOIN ticket_tiers tt ON tt.id = t.tier_id
             WHERE e.organizer_id = ?
             ORDER BY t.created_at DESC
             LIMIT 100`,
            user.id
          )
    );

    const payouts = toPlainArray<Record<string, unknown>>(
      await db.all(
        "SELECT * FROM payouts WHERE organizer_id = ? ORDER BY created_at DESC",
        user.id
      )
    );

    const merchItems = toPlainArray<Record<string, unknown>>(
      isAdmin
        ? await db.all(
            `SELECT m.*, e.title as event_title, e.slug as event_slug
             FROM merch_items m
             JOIN events e ON e.id = m.event_id
             ORDER BY m.created_at DESC`
          )
        : await db.all(
            `SELECT m.*, e.title as event_title, e.slug as event_slug
             FROM merch_items m
             JOIN events e ON e.id = m.event_id
             WHERE e.organizer_id = ?
             ORDER BY m.created_at DESC`,
            user.id
          )
    ).map(parseMerchRow);

    const merchOrders = toPlainArray<Record<string, unknown>>(
      isAdmin
        ? await db.all(
            `SELECT mo.*, m.title as merch_title, e.title as event_title, e.slug as event_slug
             FROM merch_orders mo
             JOIN merch_items m ON m.id = mo.merch_id
             JOIN events e ON e.id = mo.event_id
             ORDER BY mo.created_at DESC
             LIMIT 100`
          )
        : await db.all(
            `SELECT mo.*, m.title as merch_title, e.title as event_title, e.slug as event_slug
             FROM merch_orders mo
             JOIN merch_items m ON m.id = mo.merch_id
             JOIN events e ON e.id = mo.event_id
             WHERE e.organizer_id = ?
             ORDER BY mo.created_at DESC
             LIMIT 100`,
            user.id
          )
    );

    const merchRevenue = merchItems.reduce(
      (sum, m) => sum + m.stock_sold * m.price_ngn,
      0
    );
    const merchSoldCount = merchItems.reduce((sum, m) => sum + m.stock_sold, 0);

    const grossRevenue = events.reduce((sum, e) => sum + Number(e.gross_revenue_ngn || 0), 0);
    const totalSold = events.reduce((sum, e) => sum + Number(e.total_sold || 0), 0);
    const checkedInCount = attendees.filter((a) => Number(a.checked_in) === 1).length;
    const paidOut = payouts
      .filter((p) => String(p.status) === "paid")
      .reduce((sum, p) => sum + Number(p.amount_ngn || 0), 0);
    const pendingPayouts = payouts
      .filter((p) => String(p.status) === "pending")
      .reduce((sum, p) => sum + Number(p.amount_ngn || 0), 0);
    const availableBalance = Math.max(
      0,
      Math.round(grossRevenue * 0.95) - paidOut - pendingPayouts
    );

    return NextResponse.json({
      organizer: user,
      kpis: {
        grossRevenueNgn: grossRevenue,
        totalTicketsSold: totalSold,
        activeEvents: events.filter((e) => e.status === "published").length,
        checkedInCount,
        totalAttendeesCount: attendees.length,
        paidOutNgn: paidOut,
        pendingPayoutsNgn: pendingPayouts,
        availableBalanceNgn: availableBalance,
        merchRevenueNgn: merchRevenue,
        merchSoldCount,
      },
      events,
      attendees,
      payouts,
      merchItems,
      merchOrders,
    });
  } catch (error) {
    console.error("Organizer overview error:", error);
    return NextResponse.json({ error: "Failed to load organizer dashboard." }, { status: 500 });
  }
}
