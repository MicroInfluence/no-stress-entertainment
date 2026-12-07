import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb, toPlain } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/email";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { cleanEmail } from "@/lib/sanitize";
import { buildPortalUrl, resolvePortalFromHost } from "@/lib/subdomains";

const RESET_TTL_MINUTES = 20;
const GENERIC_SUCCESS_MESSAGE =
  "If an account matches that email on this portal, a password reset link has been sent. Check your inbox and spam folder.";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = cleanEmail(body.email);

    if (!email) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ip = getClientIp(req);

    // Strict D1 rate limits per IP and per email (prevents spam & Resend quota abuse)
    const ipLimit = await checkRateLimit(db, `forgot:ip:${ip}`, 3, 15 * 60);
    if (!ipLimit.allowed) {
      return rateLimitResponse(
        ipLimit.retryAfterSeconds,
        "Too many password reset requests from this network. Please wait before trying again."
      );
    }

    const emailLimit = await checkRateLimit(db, `forgot:email:${email}`, 3, 15 * 60);
    if (!emailLimit.allowed) {
      return rateLimitResponse(
        emailLimit.retryAfterSeconds,
        "Too many reset requests for this email. Please check your inbox or wait before trying again."
      );
    }

    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const portal = resolvePortalFromHost(host);
    const expectedRole =
      portal === "admin" ? "admin" : portal === "organizer" ? "organizer" : "user";

    const row = await db.first<{ id: number; name: string; email: string; role: string }>(
      "SELECT id, name, email, role FROM users WHERE LOWER(email) = ? AND role = ?",
      email,
      expectedRole
    );

    if (!row) {
      // Return identical 200 response so attackers cannot enumerate registered emails
      return NextResponse.json({ ok: true, message: GENERIC_SUCCESS_MESSAGE });
    }

    const account = toPlain<{ id: number; name: string; email: string; role: string }>(row);

    // Invalidate any previous unused reset tokens for this user
    await db.run(
      "UPDATE password_reset_tokens SET used = 1 WHERE user_id = ? AND used = 0",
      account.id
    );

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = Math.floor(Date.now() / 1000) + RESET_TTL_MINUTES * 60;

    await db.run(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, used)
       VALUES (?, ?, ?, 0)`,
      account.id,
      tokenHash,
      expiresAt
    );

    const resetUrl = buildPortalUrl(
      portal,
      host,
      `/reset-password?token=${encodeURIComponent(rawToken)}`
    );

    const portalLabel =
      portal === "admin"
        ? "Admin Command Center"
        : portal === "organizer"
        ? "Organizer Portal"
        : "Attendee Account";

    await sendPasswordResetEmail({
      recipientName: account.name || "Member",
      recipientEmail: account.email,
      portalLabel,
      resetUrl,
      expiresMinutes: RESET_TTL_MINUTES,
    });

    return NextResponse.json({ ok: true, message: GENERIC_SUCCESS_MESSAGE });
  } catch (error) {
    console.error("POST /api/auth/forgot-password error:", error);
    return NextResponse.json(
      { error: "Unable to process password reset right now." },
      { status: 500 }
    );
  }
}
