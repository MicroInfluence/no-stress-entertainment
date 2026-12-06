import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, toPlain } from "./db";

export type UserRole = "user" | "organizer" | "admin";

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  organization_name: string;
  verified: number;
  paystack_subaccount_code: string;
  bank_name: string;
  account_number: string;
}

const COOKIE_NAME = "nse_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

declare global {
  var __nseFallbackSessionSecret: string | undefined;
}

function getSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) return configured;
  if (!globalThis.__nseFallbackSessionSecret) {
    globalThis.__nseFallbackSessionSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalThis.__nseFallbackSessionSecret;
}

interface TokenPayload {
  uid: number;
  role: UserRole;
  exp: number;
}

export function signSessionToken(userId: number, role: UserRole): string {
  const payload: TokenPayload = {
    uid: userId,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as TokenPayload;
    if (!payload.uid || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: number, role: UserRole) {
  const token = signSessionToken(userId, role);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = await getDb();
  const row = await db.first<SessionUser>(
    `SELECT id, name, email, role, phone, organization_name, verified, paystack_subaccount_code, bank_name, account_number
     FROM users WHERE id = ?`,
    payload.uid
  );
  if (!row) return null;
  return toPlain<SessionUser>(row);
}
