import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { setSessionCookie, UserRole } from "@/lib/auth";
import { resolvePortalFromHost } from "@/lib/subdomains";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { cleanEmail, cleanText } from "@/lib/sanitize";

export async function POST(req: Request) {
  try {
    const host = req.headers.get("host");
    const portal = resolvePortalFromHost(host);

    if (portal === "admin") {
      return NextResponse.json(
        { error: "Admin accounts are provisioned internally and cannot be self-registered." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const name = cleanText(body.name, 120);
    const email = cleanEmail(body.email);
    const password = String(body.password || "");
    const phone = cleanText(body.phone, 32);
    const assignedRole: UserRole = portal === "organizer" ? "organizer" : "user";
    const organizationName =
      assignedRole === "organizer" ? cleanText(body.organization_name, 140) : "";

    if (!name || !email || password.length < 6 || password.length > 128) {
      return NextResponse.json(
        { error: "Please provide your name, a valid email, and a password (6-128 characters)." },
        { status: 400 }
      );
    }

    if (assignedRole === "organizer" && !organizationName) {
      return NextResponse.json(
        { error: "Please provide your organizer brand or promoter name." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ip = getClientIp(req);

    // Rate limit account creation across both attendee and organizer portals
    const regLimit = await checkRateLimit(db, `register:ip:${ip}`, 3, 60 * 60);
    if (!regLimit.allowed) {
      return rateLimitResponse(
        regLimit.retryAfterSeconds,
        "Too many accounts created from this network. Please try again later."
      );
    }

    const existing = await db.first(
      "SELECT id FROM users WHERE LOWER(email) = ?",
      email
    );
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Try signing in." },
        { status: 409 }
      );
    }

    const hash = bcrypt.hashSync(password, 10);
    const verified = assignedRole === "user" ? 1 : 0;
    const res = await db.run(
      `INSERT INTO users (name, email, password_hash, role, phone, organization_name, verified)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      name,
      email,
      hash,
      assignedRole,
      phone,
      organizationName,
      verified
    );

    const userId = Number(res.lastInsertRowid);

    if (assignedRole === "user") {
      // Link any previous guest orders/tickets matching this email
      await db.run(
        "UPDATE orders SET user_id = ? WHERE LOWER(buyer_email) = ? AND user_id IS NULL",
        userId,
        email
      );
      await db.run(
        "UPDATE tickets SET user_id = ? WHERE LOWER(holder_email) = ? AND user_id IS NULL",
        userId,
        email
      );
    }

    await setSessionCookie(userId, assignedRole);

    return NextResponse.json(
      {
        user: {
          id: userId,
          name,
          email,
          role: assignedRole,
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
