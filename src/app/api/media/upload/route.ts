import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getMediaBucket } from "@/lib/db";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "organizer" && user.role !== "admin")) {
      return NextResponse.json(
        { error: "Organizer or Admin account required to upload event media." },
        { status: 403 }
      );
    }

    const bucket = await getMediaBucket();
    if (!bucket) {
      return NextResponse.json(
        {
          error:
            "Cloudflare R2 bucket `MEDIA_BUCKET` is not bound yet. Enable R2 in the Cloudflare Dashboard and uncomment `r2_buckets` in wrangler.jsonc.",
        },
        { status: 503 }
      );
    }

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported image type. Use JPG, PNG, WebP, or AVIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image exceeds 5 MB limit." },
        { status: 400 }
      );
    }

    const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
    const key = `posters/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

    await bucket.put(key, await file.arrayBuffer(), {
      httpMetadata: {
        contentType: file.type,
        cacheControl: "public, max-age=31536000, immutable",
      },
      customMetadata: {
        uploadedBy: String(user.id),
      },
    });

    return NextResponse.json(
      {
        ok: true,
        key,
        url: `/api/media/${key}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("R2 upload error:", error);
    return NextResponse.json({ error: "Failed to upload media." }, { status: 500 });
  }
}
