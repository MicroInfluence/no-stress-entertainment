import { NextResponse } from "next/server";
import type { DbClient } from "./db";

export function getClientIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xff) return xff;

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "local";
}

/**
 * Normalizes Nigerian and international phone numbers to digits-only canonical form
 * so 08147357287, +2348147357287, and 234-814-735-7287 all match as 2348147357287.
 */
export function normalizePhoneNumber(raw: string): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("0")) {
    return `234${digits.slice(1)}`;
  }
  if (digits.length === 10 && /^[789]/.test(digits)) {
    return `234${digits}`;
  }
  return digits;
}

export interface RateLimitCheck {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  db: DbClient,
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitCheck> {
  const nowSec = Math.floor(Date.now() / 1000);
  const nextReset = nowSec + windowSeconds;

  const existing = await db.first<{ count: number; reset_at: number }>(
    "SELECT count, reset_at FROM rate_limits WHERE rate_key = ?",
    key
  );

  if (!existing || Number(existing.reset_at) <= nowSec) {
    await db.run(
      `INSERT INTO rate_limits (rate_key, count, reset_at)
       VALUES (?, 1, ?)
       ON CONFLICT(rate_key) DO UPDATE SET count = 1, reset_at = excluded.reset_at`,
      key,
      nextReset
    );
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: 0,
    };
  }

  const nextCount = Number(existing.count) + 1;
  const resetAt = Number(existing.reset_at);

  if (nextCount > maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, resetAt - nowSec),
    };
  }

  await db.run(
    "UPDATE rate_limits SET count = ? WHERE rate_key = ?",
    nextCount,
    key
  );

  // Light opportunistic sweep of stale buckets (~2% of requests)
  if (Math.random() < 0.02) {
    await db.run("DELETE FROM rate_limits WHERE reset_at < ?", nowSec - 3600);
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - nextCount),
    retryAfterSeconds: 0,
  };
}

export function rateLimitResponse(
  retryAfterSeconds: number,
  customMessage?: string
): NextResponse {
  const mins = Math.ceil(retryAfterSeconds / 60);
  const waitText =
    retryAfterSeconds >= 60
      ? `${mins} minute${mins === 1 ? "" : "s"}`
      : `${retryAfterSeconds} seconds`;
  return NextResponse.json(
    {
      error:
        customMessage ||
        `Too many attempts. Please wait ${waitText} before trying again.`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
      },
    }
  );
}
