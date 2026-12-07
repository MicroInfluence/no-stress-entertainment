import crypto from "node:crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb, toPlain } from "@/lib/db";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { cleanText } from "@/lib/sanitize";

export async function POST(req: Request) {
  try {
    const db = await getDb();
    const ip = getClientIp(req);

    const resetLimit = await checkRateLimit(db, `reset:ip:${ip}`, 5, 15 * 60);
    if (!resetLimit.allowed) {
      return rateLimitResponse(
        resetLimit.retryAfterSeconds,
        "Too many password reset attempts. Please wait before trying again."
      );
    }

    const body = await req.json();
    const rawToken = cleanText(body.token, 128);
    const newPassword = String(body.newPassword || "");

    if (!rawToken || !/^[a-f0-9]{64}$/i.test(rawToken)) {
      return NextResponse.json(
        { error: "This password reset link is invalid or incomplete." },
        { status: 400 }
      );
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      return NextResponse.json(
        { error: "New password must be between 8 and 128 characters." },
        { status: 400 }
      );
    }

    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const nowSec = Math.floor(Date.now() / 1000);

    const tokenRow = await db.first<{
      id: number;
      user_id: number;
      expires_at: number;
      used: number;
    }>(
      "SELECT id, user_id, expires_at, used FROM password_reset_tokens WHERE token_hash = ?",
      tokenHash
    );

    if (!tokenRow) {
      return NextResponse.json(
        { error: "This reset link is invalid or has already expired. Please request a new one." },
        { status: 400 }
      );
    }

    const tokenRec = toPlain<{
      id: number;
      user_id: number;
      expires_at: number;
      used: number;
    }>(tokenRow);

    if (Number(tokenRec.used) !== 0 || Number(tokenRec.expires_at) <= nowSec) {
      return NextResponse.json(
        { error: "This reset link has expired or already been used. Please request a new one." },
        { status: 400 }
      );
    }

    // Atomically consume token (prevents race condition / replay)
    const consume = await db.run(
      "UPDATE password_reset_tokens SET used = 1 WHERE id = ? AND used = 0",
      tokenRec.id
    );
    if (consume.changes === 0) {
      return NextResponse.json(
        { error: "This reset link has already been used." },
        { status: 400 }
      );
    }

    const nextHash = bcrypt.hashSync(newPassword, 10);
    await db.run(
      "UPDATE users SET password_hash = ? WHERE id = ?",
      nextHash,
      tokenRec.user_id
    );

    // Opportunistic cleanup of expired tokens
    await db.run(
      "DELETE FROM password_reset_tokens WHERE expires_at < ? OR used = 1",
      nowSec - 86400
    );

    return NextResponse.json({
      ok: true,
      message: "Password reset successfully. You can now sign in with your new password.",
    });
  } catch (error) {
    console.error("POST /api/auth/reset-password error:", error);
    return NextResponse.json(
      { error: "Unable to reset password right now." },
      { status: 500 }
    );
  }
}
