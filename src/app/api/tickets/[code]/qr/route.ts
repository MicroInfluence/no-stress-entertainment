import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { generateTicketQrPngBuffer } from "@/lib/qr";

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const normalized = decodeURIComponent(code || "").trim().toUpperCase();
    if (!/^NSE-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized)) {
      return NextResponse.json({ error: "Invalid ticket code." }, { status: 400 });
    }

    const db = await getDb();
    const exists = await db.first<{ id: number }>(
      "SELECT id FROM tickets WHERE UPPER(ticket_code) = ?",
      normalized
    );
    if (!exists) {
      return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
    }

    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const proto = req.headers.get("x-forwarded-proto");
    const png = generateTicketQrPngBuffer(normalized, host, proto);

    return new NextResponse(new Uint8Array(png), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("GET /api/tickets/[code]/qr error:", error);
    return NextResponse.json({ error: "Unable to generate QR image." }, { status: 500 });
  }
}
