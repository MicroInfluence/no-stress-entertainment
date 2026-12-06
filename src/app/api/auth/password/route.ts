import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import { getDb, toPlain } from "@/lib/db";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

    const body = await req.json();
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");
    const newEmailRaw = String(body.newEmail || "").trim().toLowerCase();

    if (!currentPassword) {
      return NextResponse.json(
        { error: "Current password is required." },
        { status: 400 }
      );
    }

    if (newPassword && newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters." },
        { status: 400 }
      );
    }

    if (!newPassword && !newEmailRaw) {
      return NextResponse.json(
        { error: "Enter a new password or updated email address." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ip = getClientIp(req);
    const pwLimit = await checkRateLimit(db, `password:${user.id}:${ip}`, 5, 15 * 60);
    if (!pwLimit.allowed) {
      return rateLimitResponse(
        pwLimit.retryAfterSeconds,
        "Too many password change attempts. Please wait before trying again."
      );
    }

    const row = await db.first<{ id: number; email: string; password_hash: string }>(
      "SELECT id, email, password_hash FROM users WHERE id = ?",
      user.id
    );
    if (!row) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
    const existing = toPlain<{ id: number; email: string; password_hash: string }>(row);

    const valid = bcrypt.compareSync(currentPassword, existing.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    let nextEmail = existing.email;
    if (newEmailRaw && newEmailRaw !== existing.email.toLowerCase()) {
      if (!newEmailRaw.includes("@") || !newEmailRaw.includes(".")) {
        return NextResponse.json(
          { error: "Enter a valid email address." },
          { status: 400 }
        );
      }
      const clash = await db.first<{ id: number }>(
        "SELECT id FROM users WHERE LOWER(email) = ? AND id != ?",
        newEmailRaw,
        user.id
      );
      if (clash) {
        return NextResponse.json(
          { error: "That email address is already in use." },
          { status: 409 }
        );
      }
      nextEmail = newEmailRaw;
    }

    const nextHash = newPassword ? bcrypt.hashSync(newPassword, 10) : existing.password_hash;

    await db.run(
      "UPDATE users SET email = ?, password_hash = ? WHERE id = ?",
      nextEmail,
      nextHash,
      user.id
    );

    return NextResponse.json({
      ok: true,
      email: nextEmail,
      message: newPassword
        ? "Account credentials updated successfully."
        : "Account email updated successfully.",
    });
  } catch (error) {
    console.error("POST /api/auth/password error:", error);
    return NextResponse.json(
      { error: "Could not update credentials right now." },
      { status: 500 }
    );
  }
}
