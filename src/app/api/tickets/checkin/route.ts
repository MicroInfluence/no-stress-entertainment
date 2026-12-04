import { NextResponse } from "next/server";
import { getDb, toPlain } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json(
        { error: "Organizer or Admin privileges required for gate check-in." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const rawCode = String(body.ticket_code || "").trim().toUpperCase();
    if (!rawCode) {
      return NextResponse.json({ error: "Enter or scan a ticket code." }, { status: 400 });
    }

    // Allow pasting full QR JSON payload or plain NSE-XXXX-XXXX code
    let ticketCode = rawCode;
    if (rawCode.startsWith("{")) {
      try {
        const parsed = JSON.parse(String(body.ticket_code));
        if (parsed.code) ticketCode = String(parsed.code).trim().toUpperCase();
      } catch {
        // fallback to raw
      }
    }

    const db = getDb();
    const row = db
      .prepare(
        `SELECT t.*, e.title as event_title, e.organizer_id, e.venue, tt.name as tier_name
         FROM tickets t
         JOIN events e ON e.id = t.event_id
         JOIN ticket_tiers tt ON tt.id = t.tier_id
         WHERE UPPER(t.ticket_code) = ?`
      )
      .get(ticketCode);

    if (!row) {
      return NextResponse.json(
        { valid: false, error: `No ticket found matching code ${ticketCode}.` },
        { status: 404 }
      );
    }

    const ticket = toPlain<{
      id: number;
      ticket_code: string;
      holder_name: string;
      holder_email: string;
      event_title: string;
      organizer_id: number;
      venue: string;
      tier_name: string;
      checked_in: number;
      checked_in_at: string | null;
    }>(row);

    if (user.role === "organizer" && ticket.organizer_id !== user.id) {
      return NextResponse.json(
        { valid: false, error: "This ticket belongs to another organizer's event." },
        { status: 403 }
      );
    }

    if (ticket.checked_in === 1) {
      return NextResponse.json({
        valid: true,
        alreadyCheckedIn: true,
        message: `Already checked in earlier (${ticket.checked_in_at || "verified"}).`,
        ticket,
      });
    }

    const nowIso = new Date().toISOString();
    db.prepare("UPDATE tickets SET checked_in = 1, checked_in_at = ? WHERE id = ?").run(
      nowIso,
      ticket.id
    );

    return NextResponse.json({
      valid: true,
      alreadyCheckedIn: false,
      message: `Check-in confirmed for ${ticket.holder_name} (${ticket.tier_name}).`,
      ticket: { ...ticket, checked_in: 1, checked_in_at: nowIso },
    });
  } catch (error) {
    console.error("Ticket check-in error:", error);
    return NextResponse.json({ error: "Gate check-in failed." }, { status: 500 });
  }
}
