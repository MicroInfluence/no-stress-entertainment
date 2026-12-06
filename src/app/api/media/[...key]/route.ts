import { NextResponse } from "next/server";
import { getMediaBucket } from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const bucket = await getMediaBucket();
    if (!bucket) {
      return NextResponse.json({ error: "R2 storage not bound." }, { status: 503 });
    }

    const { key } = await context.params;
    const objectKey = key.join("/");
    if (!objectKey || objectKey.includes("..")) {
      return NextResponse.json({ error: "Invalid media key." }, { status: 400 });
    }

    const obj = await bucket.get(objectKey);
    if (!obj) {
      return NextResponse.json({ error: "Media not found." }, { status: 404 });
    }

    const headers = new Headers();
    headers.set("Content-Type", obj.httpMetadata?.contentType || "application/octet-stream");
    headers.set("Cache-Control", obj.httpMetadata?.cacheControl || "public, max-age=31536000, immutable");
    headers.set("ETag", obj.httpEtag);

    return new NextResponse(obj.body, { headers });
  } catch (error) {
    console.error("R2 media read error:", error);
    return NextResponse.json({ error: "Failed to load media." }, { status: 500 });
  }
}
