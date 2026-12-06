import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, getMediaBucket } from "@/lib/db";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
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

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported image type. Upload JPG, PNG, WebP, or AVIF." },
        { status: 400 }
      );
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

    const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
    const key = `posters/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();

    if (bucket) {
      await bucket.put(key, arrayBuffer, {
        httpMetadata: {
          contentType: file.type,
          cacheControl: "public, max-age=31536000, immutable",
        },
        customMetadata: {
          uploadedBy: String(user.id),
        },
      });
    } else {
      const db = await getDb();
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      await db.run(
        `INSERT INTO media_assets (key, content_type, data_base64, uploaded_by)
         VALUES (?, ?, ?, ?)`,
        key,
        file.type,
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
