import { NextResponse } from "next/server";
import { getDb, getMediaBucket } from "@/lib/db";
import { SAFE_SERVED_MEDIA_TYPES } from "@/lib/sanitize";

const VALID_MEDIA_KEY = /^(posters|receipts|merch)\/[A-Za-z0-9._-]+$/;

function buildSafeMediaHeaders(objectKey: string, rawContentType: string): Headers {
  const isReceipt = objectKey.startsWith("receipts/");
  const safeType = SAFE_SERVED_MEDIA_TYPES.has(rawContentType)
    ? rawContentType
    : "application/octet-stream";

  const headers = new Headers();
  headers.set("Content-Type", safeType);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  headers.set("Referrer-Policy", "no-referrer");

  if (isReceipt) {
    headers.set("Cache-Control", "private, no-store");
    headers.set("X-Robots-Tag", "noindex, nofollow");
  } else {
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
  }

  return headers;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await context.params;
    const objectKey = key.join("/");
    if (!objectKey || objectKey.includes("..") || !VALID_MEDIA_KEY.test(objectKey)) {
      return NextResponse.json({ error: "Invalid media key." }, { status: 400 });
    }

    const bucket = await getMediaBucket();
    if (bucket) {
      const obj = await bucket.get(objectKey);
      if (obj) {
        const headers = buildSafeMediaHeaders(
          objectKey,
          obj.httpMetadata?.contentType || "application/octet-stream"
        );
        if (obj.httpEtag) headers.set("ETag", obj.httpEtag);
        return new NextResponse(obj.body, { headers });
      }
    }

    const db = await getDb();
    const row = await db.first<{ content_type: string; data_base64: string }>(
      "SELECT content_type, data_base64 FROM media_assets WHERE key = ?",
      objectKey
    );

    if (!row) {
      return NextResponse.json({ error: "Media not found." }, { status: 404 });
    }

    const bytes = Buffer.from(row.data_base64, "base64");
    const headers = buildSafeMediaHeaders(objectKey, row.content_type || "");
    return new NextResponse(bytes, { headers });
  } catch (error) {
    console.error("Media read error:", error);
    return NextResponse.json({ error: "Failed to load media." }, { status: 500 });
  }
}
