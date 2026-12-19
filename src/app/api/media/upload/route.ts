import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, getMediaBucket } from "@/lib/db";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { verifyUploadedFileBytes } from "@/lib/sanitize";

const MAX_R2_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_D1_BYTES = 1.5 * 1024 * 1024; // 1.5 MB fallback when R2 not yet enabled

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json(
        { error: "Organizer or Admin account required to upload event cover photos." },
        { status: 403 }
      );
    }

    const db = await getDb();
    const ip = getClientIp(req);
    const uploadLimit = await checkRateLimit(db, `media:${user.id}:${ip}`, 20, 15 * 60);
    if (!uploadLimit.allowed) {
      return rateLimitResponse(
        uploadLimit.retryAfterSeconds,
        "Too many cover uploads. Please wait a few minutes."
      );
    }

    const form = await req.formData();
    const file = form.get("file");
    const rawFolder = String(form.get("folder") || "").trim().toLowerCase();
    const folder = rawFolder === "merch" ? "merch" : "posters";
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    }

    const bucket = await getMediaBucket();
    const maxAllowed = bucket ? MAX_R2_BYTES : MAX_D1_BYTES;
    if (file.size > maxAllowed) {
      return NextResponse.json(
        {
          error: bucket
            ? "Image exceeds 5 MB limit."
            : "Image exceeds 1.5 MB limit. Try a slightly smaller JPG/WebP.",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const verified = verifyUploadedFileBytes(new Uint8Array(arrayBuffer), {
      allowPdf: false,
    });
    if (!verified.ok) {
      return NextResponse.json({ error: verified.error }, { status: 400 });
    }

    const key = `${folder}/${Date.now()}-${crypto.randomBytes(12).toString("hex")}.${verified.ext}`;

    if (bucket) {
      await bucket.put(key, arrayBuffer, {
        httpMetadata: {
          contentType: verified.contentType,
          cacheControl: "public, max-age=31536000, immutable",
        },
        customMetadata: {
          uploadedBy: String(user.id),
        },
      });
    } else {
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      await db.run(
        `INSERT INTO media_assets (key, content_type, data_base64, uploaded_by)
         VALUES (?, ?, ?, ?)`,
        key,
        verified.contentType,
        base64,
        user.id
      );
    }

    return NextResponse.json(
      {
        ok: true,
        key,
        url: `/api/media/${key}`,
        storage: bucket ? "r2" : "d1",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Media upload error:", error);
    return NextResponse.json({ error: "Failed to upload cover photo." }, { status: 500 });
  }
}
