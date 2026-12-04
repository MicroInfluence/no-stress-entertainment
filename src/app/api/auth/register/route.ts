import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { setSessionCookie, UserRole } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const phone = String(body.phone || "").trim();
    const requestedRole = body.role === "organizer" ? "organizer" : "user";
    const organizationName = String(body.organization_name || "").trim();

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: "Please provide your name, a valid email, and a password (6+ characters)." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM users WHERE LOWER(email) = ?")
      .get(email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Try signing in." },
        { status: 409 }
      );
    }

    const hash = bcrypt.hashSync(password, 10);
    const verified = requestedRole === "user" ? 1 : 0;
    const res = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, phone, organization_name, verified)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(name, email, hash, requestedRole, phone, organizationName, verified);

    const userId = Number(res.lastInsertRowid);

    // Link any previous guest orders/tickets matching this email
    db.prepare("UPDATE orders SET user_id = ? WHERE LOWER(buyer_email) = ? AND user_id IS NULL").run(
      userId,
      email
    );
    db.prepare("UPDATE tickets SET user_id = ? WHERE LOWER(holder_email) = ? AND user_id IS NULL").run(
      userId,
      email
    );

    await setSessionCookie(userId, requestedRole as UserRole);

    return NextResponse.json(
      {
        user: {
          id: userId,
          name,
          email,
          role: requestedRole,
          phone,
          organization_name: organizationName,
          verified,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Could not create your account right now." },
      { status: 500 }
    );
  }
}
