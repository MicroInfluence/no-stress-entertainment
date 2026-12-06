import { NextResponse } from "next/server";
import { getDb, toPlainArray } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim();
    const favoriteVibe = String(body.favorite_vibe || "All Vibes").trim();

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const db = await getDb();
    const existing = await db.first(
      "SELECT id FROM newsletter_subscribers WHERE LOWER(email) = ?",
      email
    );

    if (existing) {
      await db.run(
        "UPDATE newsletter_subscribers SET status = 'active', favorite_vibe = ?, name = COALESCE(NULLIF(?, ''), name) WHERE LOWER(email) = ?",
        favoriteVibe,
        name,
        email
      );
      return NextResponse.json({
        ok: true,
        message: "You're already on the No Stress VIP Insider list. Preferences updated!",
      });
    }

    await db.run(
      "INSERT INTO newsletter_subscribers (email, name, favorite_vibe, status) VALUES (?, ?, ?, 'active')",
      email,
      name,
      favoriteVibe
    );

    return NextResponse.json(
      {
        ok: true,
        message: "Welcome to No Stress Insider! You'll get early-bird drops and secret guest lists first.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Newsletter subscribe error:", error);
    return NextResponse.json({ error: "Could not subscribe right now." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required to send broadcasts." }, { status: 403 });
    }

    const body = await req.json();
    const subject = String(body.subject || "").trim();
    const previewText = String(body.preview_text || "").trim();
    const bodyHtml = String(body.body_html || "").trim();
    const targetVibe = String(body.target_vibe || "All Vibes").trim();

    if (!subject || !bodyHtml) {
      return NextResponse.json({ error: "Subject and message body are required." }, { status: 400 });
    }

    const db = await getDb();
    const recipients = toPlainArray<{ email: string }>(
      targetVibe === "All Vibes"
        ? await db.all("SELECT email FROM newsletter_subscribers WHERE status = 'active'")
        : await db.all(
            "SELECT email FROM newsletter_subscribers WHERE status = 'active' AND (favorite_vibe = ? OR favorite_vibe = 'All Vibes')",
            targetVibe
          )
    );

    await db.run(
      `INSERT INTO newsletter_campaigns (subject, preview_text, body_html, target_vibe, recipient_count, sent_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      subject,
      previewText,
      bodyHtml,
      targetVibe,
      recipients.length,
      user.id
    );

    return NextResponse.json({
      ok: true,
      recipientCount: recipients.length,
      message: `Broadcast dispatched to ${recipients.length} active subscriber(s).`,
    });
  } catch (error) {
    console.error("Newsletter broadcast error:", error);
    return NextResponse.json({ error: "Failed to broadcast campaign." }, { status: 500 });
  }
}
