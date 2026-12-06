import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sendAdminContactAlertEmail } from "@/lib/email";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { cleanEmail, cleanText } from "@/lib/sanitize";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = cleanText(body.name, 120);
    const email = cleanEmail(body.email);
    const phone = cleanText(body.phone, 32);
    const channel = cleanText(body.channel || "web_form", 40);
    const subject = cleanText(body.subject || "General Inquiry", 160);
    const message = cleanText(body.message, 2500, { multiline: true });

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Please provide your name, a valid email, and message." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ip = getClientIp(req);
    const contactLimit = await checkRateLimit(db, `contact:ip:${ip}`, 5, 15 * 60);
    if (!contactLimit.allowed) {
      return rateLimitResponse(
        contactLimit.retryAfterSeconds,
        "Too many inquiries sent recently. Please wait a few minutes."
      );
    }

    await db.run(
      `INSERT INTO contact_messages (name, email, phone, channel, subject, message, status)
       VALUES (?, ?, ?, ?, ?, ?, 'unread')`,
      name,
      email,
      phone,
      channel,
      subject,
      message
    );

    await sendAdminContactAlertEmail({
      name,
      email,
      phone,
      subject,
      message,
      channel,
    });

    return NextResponse.json(
      {
        ok: true,
        message: "Message received! Our No Stress Concierge team will get back to you shortly.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Contact submit error:", error);
    return NextResponse.json({ error: "Could not send message right now." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const body = await req.json();
    const id = Number(body.id);
    const status = body.status === "unread" ? "unread" : "resolved";
    const adminNote = String(body.admin_note ?? "").trim();

    if (!id) {
      return NextResponse.json({ error: "Message id required." }, { status: 400 });
    }

    const db = await getDb();
    await db.run(
      "UPDATE contact_messages SET status = ?, admin_note = ? WHERE id = ?",
      status,
      adminNote,
      id
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Contact update error:", error);
    return NextResponse.json({ error: "Could not update inquiry." }, { status: 500 });
  }
}
