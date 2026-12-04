import { NextResponse } from "next/server";
import { getDb, toPlainArray } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json({ error: "Organizer access required." }, { status: 403 });
    }

    const db = getDb();
    const isAdmin = user.role === "admin";

    const events = toPlainArray<Record<string, unknown>>(
      isAdmin
        ? db
            .prepare(
              `SELECT e.*,
                      (SELECT COALESCE(SUM(quantity_total), 0) FROM ticket_tiers WHERE event_id = e.id) as total_capacity,
                      (SELECT COALESCE(SUM(quantity_sold), 0) FROM ticket_tiers WHERE event_id = e.id) as total_sold,
                      (SELECT COALESCE(SUM(quantity_sold * price_ngn), 0) FROM ticket_tiers WHERE event_id = e.id) as gross_revenue_ngn
               FROM events e
               ORDER BY e.created_at DESC`
            )
            .all()
        : db
            .prepare(
              `SELECT e.*,
                      (SELECT COALESCE(SUM(quantity_total), 0) FROM ticket_tiers WHERE event_id = e.id) as total_capacity,
                      (SELECT COALESCE(SUM(quantity_sold), 0) FROM ticket_tiers WHERE event_id = e.id) as total_sold,
                      (SELECT COALESCE(SUM(quantity_sold * price_ngn), 0) FROM ticket_tiers WHERE event_id = e.id) as gross_revenue_ngn
               FROM events e
               WHERE e.organizer_id = ?
               ORDER BY e.created_at DESC`
            )
            .all(user.id)
    );

    const attendees = toPlainArray<Record<string, unknown>>(
      isAdmin
        ? db
            .prepare(
              `SELECT t.id, t.ticket_code, t.holder_name, t.holder_email, t.checked_in, t.checked_in_at, t.created_at,
                      e.title as event_title, tt.name as tier_name, tt.price_ngn
               FROM tickets t
               JOIN events e ON e.id = t.event_id
               JOIN ticket_tiers tt ON tt.id = t.tier_id
               ORDER BY t.created_at DESC
               LIMIT 100`
            )
            .all()
        : db
            .prepare(
              `SELECT t.id, t.ticket_code, t.holder_name, t.holder_email, t.checked_in, t.checked_in_at, t.created_at,
                      e.title as event_title, tt.name as tier_name, tt.price_ngn
               FROM tickets t
               JOIN events e ON e.id = t.event_id
               JOIN ticket_tiers tt ON tt.id = t.tier_id
               WHERE e.organizer_id = ?
               ORDER BY t.created_at DESC
               LIMIT 100`
            )
            .all(user.id)
    );

    const payouts = toPlainArray<Record<string, unknown>>(
      db
        .prepare("SELECT * FROM payouts WHERE organizer_id = ? ORDER BY created_at DESC")
        .all(user.id)
    );

    const grossRevenue = events.reduce((sum, e) => sum + Number(e.gross_revenue_ngn || 0), 0);
    const totalSold = events.reduce((sum, e) => sum + Number(e.total_sold || 0), 0);
    const checkedInCount = attendees.filter((a) => Number(a.checked_in) === 1).length;
    const paidOut = payouts.reduce((sum, p) => sum + Number(p.amount_ngn || 0), 0);
    const availableBalance = Math.max(0, Math.round(grossRevenue * 0.95) - paidOut);

    return NextResponse.json({
      organizer: user,
      kpis: {
        grossRevenueNgn: grossRevenue,
        totalTicketsSold: totalSold,
        activeEvents: events.filter((e) => e.status === "published").length,
        checkedInCount,
        totalAttendeesCount: attendees.length,
        paidOutNgn: paidOut,
        availableBalanceNgn: availableBalance,
      },
      events,
      attendees,
      payouts,
    });
  } catch (error) {
    console.error("Organizer overview error:", error);
    return NextResponse.json({ error: "Failed to load organizer dashboard." }, { status: 500 });
  }
}
