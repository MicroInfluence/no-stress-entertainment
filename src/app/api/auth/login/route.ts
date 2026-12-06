import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb, toPlain } from "@/lib/db";
import { setSessionCookie, UserRole } from "@/lib/auth";
import { buildPortalUrl, resolvePortalFromHost } from "@/lib/subdomains";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ip = getClientIp(req);

    // Rate limit sign-in attempts per IP and per IP+email (users, organizers, and admins)
    const ipLimit = await checkRateLimit(db, `login:ip:${ip}`, 10, 15 * 60);
    if (!ipLimit.allowed) {
      return rateLimitResponse(
        ipLimit.retryAfterSeconds,
        "Too many sign-in attempts from this network. Please wait before trying again."
      );
    }
    const acctLimit = await checkRateLimit(db, `login:acct:${ip}:${email}`, 5, 15 * 60);
    if (!acctLimit.allowed) {
      return rateLimitResponse(
        acctLimit.retryAfterSeconds,
        "Too many sign-in attempts for this account. Please wait before trying again."
      );
    }

    const row = await db.first(
      "SELECT * FROM users WHERE LOWER(email) = ?",
      email
    );

    if (!row) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const user = toPlain<{
      id: number;
      name: string;
      email: string;
      password_hash: string;
      role: UserRole;
      phone: string;
      organization_name: string;
      verified: number;
    }>(row);

    const valid = bcrypt.compareSync(password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const host = req.headers.get("host");
    const portal = resolvePortalFromHost(host);

    if (portal === "admin" && user.role !== "admin") {
      return NextResponse.json(
        { error: "Access denied. Only No Stress HQ Admin accounts can sign in on this subdomain." },
        { status: 403 }
      );
    }

    if (portal === "organizer" && user.role !== "organizer") {
      return NextResponse.json(
        { error: "Access denied. Only Event Organizer accounts can sign in on this subdomain." },
        { status: 403 }
      );
    }

    if (portal === "public" && user.role !== "user") {
      const targetPortal = user.role === "admin" ? "admin" : "organizer";
      const portalUrl = buildPortalUrl(targetPortal, host);
      return NextResponse.json(
        {
          error: `${
            user.role === "admin" ? "Admin" : "Organizer"
          } accounts must sign in on their dedicated portal (${portalUrl}).`,
        },
        { status: 403 }
      );
    }

    await setSessionCookie(user.id, user.role);

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        organization_name: user.organization_name,
        verified: user.verified,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
