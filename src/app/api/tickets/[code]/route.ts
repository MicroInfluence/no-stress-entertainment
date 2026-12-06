import { NextResponse } from "next/server";
import { getDb, toPlain } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { extractTicketCode, generateTicketQrDataUrl, getTicketVerificationUrl } from "@/lib/qr";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "";
  const shown = local.slice(0, 2);
  return `${shown}${"*".repeat(Math.max(2, local.length - 2))}@${domain}`;
}

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const ticketCode = extractTicketCode(code);
    if (!ticketCode) {
      return NextResponse.json({ error: "Invalid ticket code." }, { status: 400 });
    }

    const db = await getDb();
    const row = await db.first<Record<string, unknown>>(
      `SELECT t.*, e.title as event_title, e.slug as event_slug, e.venue, e.city, e.event_date,
              e.doors_open, e.cover_image, e.organizer_id,
              tt.name as tier_name, tt.price_ngn,
              o.reference as order_reference, o.payment_status
       FROM tickets t
       JOIN events e ON e.id = t.event_id
       JOIN ticket_tiers tt ON tt.id = t.tier_id
       JOIN orders o ON o.id = t.order_id
       WHERE UPPER(t.ticket_code) = ?`,
      ticketCode
    );

    if (!row) {
      return NextResponse.json(
        { valid: false, error: `No valid ticket found for code ${ticketCode}.` },
        { status: 404 }
      );
    }

    const ticket = toPlain<Record<string, unknown>>(row);
    const user = await getCurrentUser();
    const isAdmin = user?.role === "admin";
    const isEventOrganizer =
      user?.role === "organizer" && Number(ticket.organizer_id) === Number(user.id);
    const isOwner =
      Boolean(user) &&
      (Number(ticket.user_id) === Number(user?.id) ||
        String(ticket.holder_email || "").toLowerCase() === String(user?.email || "").toLowerCase());

    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const proto = req.headers.get("x-forwarded-proto");
    const qrDataUrl = await generateTicketQrDataUrl(String(ticket.ticket_code), host, proto);
    const verificationUrl = getTicketVerificationUrl(String(ticket.ticket_code), host, proto);

    return NextResponse.json({
      valid: ticket.payment_status === "paid",
      canCheckIn: isAdmin || isEventOrganizer,
      verificationUrl,
      ticket: {
        id: ticket.id,
        ticket_code: ticket.ticket_code,
        holder_name: ticket.holder_name,
        holder_email:
          isAdmin || isEventOrganizer || isOwner
            ? ticket.holder_email
            : maskEmail(String(ticket.holder_email || "")),
        checked_in: Number(ticket.checked_in || 0),
        checked_in_at: ticket.checked_in_at || null,
        event_title: ticket.event_title,
        event_slug: ticket.event_slug,
        venue: ticket.venue,
        city: ticket.city,
        event_date: ticket.event_date,
        doors_open: ticket.doors_open,
        cover_image: ticket.cover_image,
        tier_name: ticket.tier_name,
        price_ngn: ticket.price_ngn,
        order_reference: ticket.order_reference,
        qr_data_url: qrDataUrl,
      },
    });
  } catch (error) {
    console.error("GET /api/tickets/[code] error:", error);
    return NextResponse.json({ error: "Could not verify ticket right now." }, { status: 500 });
  }
}
