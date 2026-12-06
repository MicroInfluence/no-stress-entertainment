export interface VerifiedUploadFile {
  ok: true;
  contentType: "image/jpeg" | "image/png" | "image/webp" | "image/avif" | "application/pdf";
  ext: "jpg" | "png" | "webp" | "avif" | "pdf";
}

export interface RejectedUploadFile {
  ok: false;
  error: string;
}

const PDF_ACTIVE_CONTENT_REGEX =
  /\/(JavaScript|JS|OpenAction|Launch|EmbeddedFile|RichMedia|XFA|SubmitForm|ImportData|AA)\b|javascript\s*:/i;

const POLYGLOT_HTML_REGEX = /<\s*(script|svg|html|iframe|object|embed)\b|<!doctype\s+html/i;

/**
 * Verifies uploaded file contents strictly by binary magic bytes (never trusting browser MIME or filename).
 * Blocks spoofed executables/HTML/SVG and rejects PDFs containing embedded scripts or launch actions.
 */
export function verifyUploadedFileBytes(
  bytes: Uint8Array,
  options: { allowPdf: boolean }
): VerifiedUploadFile | RejectedUploadFile {
  if (!bytes || bytes.length < 12) {
    return { ok: false, error: "File is empty or too small to be a valid image or receipt." };
  }

  // 1. JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const headText = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 2048))).toString("latin1");
    if (POLYGLOT_HTML_REGEX.test(headText)) {
      return { ok: false, error: "Image file rejected: suspicious embedded markup detected." };
    }
    return { ok: true, contentType: "image/jpeg", ext: "jpg" };
  }

  // 2. PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    const headText = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 2048))).toString("latin1");
    if (POLYGLOT_HTML_REGEX.test(headText)) {
      return { ok: false, error: "Image file rejected: suspicious embedded markup detected." };
    }
    return { ok: true, contentType: "image/png", ext: "png" };
  }

  // 3. WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ok: true, contentType: "image/webp", ext: "webp" };
  }

  // 4. AVIF: .... "ftyp" ("avif" | "avis" | "mif1" | "msf1")
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = Buffer.from(bytes.subarray(8, 12)).toString("ascii");
    if (brand === "avif" || brand === "avis" || brand === "mif1" || brand === "msf1") {
      return { ok: true, contentType: "image/avif", ext: "avif" };
    }
  }

  // 5. PDF: "%PDF-" (25 50 44 46 2D)
  if (
    options.allowPdf &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    const fullLatin1 = Buffer.from(bytes).toString("latin1");
    if (PDF_ACTIVE_CONTENT_REGEX.test(fullLatin1)) {
      return {
        ok: false,
        error:
          "PDF rejected because it contains embedded scripts or active actions. Please upload a screenshot (JPG or PNG) of your receipt instead.",
      };
    }
    return { ok: true, contentType: "application/pdf", ext: "pdf" };
  }

  return {
    ok: false,
    error: options.allowPdf
      ? "Invalid file content. Upload a genuine JPG, PNG, WebP, AVIF, or clean PDF receipt."
      : "Invalid image content. Upload a genuine JPG, PNG, WebP, or AVIF photo.",
  };
}

/**
 * Strips null bytes and unsafe control characters and caps string length for safe DB storage.
 */
export function cleanText(
  raw: unknown,
  maxLen: number,
  options: { multiline?: boolean } = {}
): string {
  let str = String(raw ?? "");
  if (options.multiline) {
    // Strip NUL and C0/DEL control chars except \n (0x0A) and \r (0x0D) and \t (0x09)
    str = str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  } else {
    // Collapse newlines/tabs and strip all control chars
    str = str.replace(/[\u0000-\u001F\u007F]/g, " ");
  }
  str = str.trim();
  if (str.length > maxLen) {
    str = str.slice(0, maxLen).trim();
  }
  return str;
}

const STRICT_EMAIL_REGEX =
  /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/;

export function cleanEmail(raw: unknown): string {
  const normalized = cleanText(raw, 254).toLowerCase();
  if (!normalized || !STRICT_EMAIL_REGEX.test(normalized)) {
    return "";
  }
  return normalized;
}

/**
 * Allows only safe relative app media URLs (/images/..., /api/media/...) or https:// URLs.
 * Rejects javascript:, data:, vbscript:, and malformed schemes.
 */
export function cleanSafeMediaUrl(raw: unknown): string {
  const url = cleanText(raw, 512);
  if (!url) return "";
  if (url.startsWith("/images/") || url.startsWith("/api/media/")) {
    if (url.includes("..") || url.includes("\\")) return "";
    return url;
  }
  if (/^https:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      return "";
    }
  }
  return "";
}

export const SAFE_SERVED_MEDIA_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
]);
