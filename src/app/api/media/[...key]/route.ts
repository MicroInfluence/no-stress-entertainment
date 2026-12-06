import { NextResponse } from "next/server";
import { getDb, getMediaBucket } from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await context.params;
    const objectKey = key.join("/");
    if (!objectKey || objectKey.includes("..")) {
      return NextResponse.json({ error: "Invalid media key." }, { status: 400 });
    }

    const bucket = await getMediaBucket();
    if (bucket) {
      const obj = await bucket.get(objectKey);
      if (obj) {
        const headers = new Headers();
        headers.set("Content-Type", obj.httpMetadata?.contentType || "application/octet-stream");
        headers.set(
          "Cache-Control",
          obj.httpMetadata?.cacheControl || "public, max-age=31536000, immutable"
        );
        headers.set("ETag", obj.httpEtag);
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
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": row.content_type || "image/jpeg",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("Media read error:", error);
    return NextResponse.json({ error: "Failed to load media." }, { status: 500 });
  }
}
