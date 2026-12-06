import zlib from "node:zlib";
import QRCode from "qrcode";
import { getSiteUrl } from "./site";

export function getTicketVerificationUrl(
  ticketCode: string,
  requestHost?: string | null,
  requestProto?: string | null
): string {
  const base = getSiteUrl(requestHost, requestProto);
  return `${base}/tickets/${encodeURIComponent(ticketCode.trim().toUpperCase())}`;
}

export async function generateTicketQrDataUrl(
  ticketCode: string,
  requestHost?: string | null,
  requestProto?: string | null
): Promise<string> {
  const url = getTicketVerificationUrl(ticketCode, requestHost, requestProto);
  const svg = await QRCode.toString(url, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    width: 240,
    color: {
      dark: "#070A12",
      light: "#FFFFFF",
    },
  });
  const base64 = Buffer.from(svg, "utf8").toString("base64");
  return `data:image/svg+xml;base64,${base64}`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/**
 * Generates a crisp PNG QR buffer in pure JS (Cloudflare Workers compatible, no canvas dependency).
 * Used for email ticket passes where clients like Gmail strip inline SVG images.
 */
export function generateTicketQrPngBuffer(
  ticketCode: string,
  requestHost?: string | null,
  requestProto?: string | null,
  scale = 7,
  marginModules = 2
): Buffer {
  const url = getTicketVerificationUrl(ticketCode, requestHost, requestProto);
  const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
  const moduleCount = qr.modules.size;
  const totalModules = moduleCount + marginModules * 2;
  const width = totalModules * scale;
  const height = width;

  // RGB raw scanlines (1 filter byte + width * 3 bytes per row)
  const stride = 1 + width * 3;
  const raw = Buffer.alloc(stride * height);

  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type: None
    const my = Math.floor(y / scale) - marginModules;

    for (let x = 0; x < width; x++) {
      const mx = Math.floor(x / scale) - marginModules;
      const isDark =
        mx >= 0 &&
        my >= 0 &&
        mx < moduleCount &&
        my < moduleCount &&
        Boolean(qr.modules.get(my, mx));

      const px = rowStart + 1 + x * 3;
      if (isDark) {
        raw[px] = 7; // #070A12
        raw[px + 1] = 10;
        raw[px + 2] = 18;
      } else {
        raw[px] = 255; // #FFFFFF
        raw[px + 1] = 255;
        raw[px + 2] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: Truecolor (RGB)
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idat = zlib.deflateSync(raw, { level: 6 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export function extractTicketCode(rawInput: string): string {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) return "";

  // 1. JSON QR payload (legacy compatibility)
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as { code?: string };
      if (parsed.code) return String(parsed.code).trim().toUpperCase();
    } catch {
      // fall through
    }
  }

  // 2. Ticket verification URL (e.g. https://nostressentertainment.com/tickets/NSE-XXXX-XXXX)
  const urlMatch = trimmed.match(/\/tickets\/([A-Za-z0-9-]+)/i);
  if (urlMatch?.[1]) {
    return decodeURIComponent(urlMatch[1]).trim().toUpperCase();
  }

  // 3. Direct NSE-XXXX-XXXX match anywhere in string
  const codeMatch = trimmed.match(/NSE-[A-Z0-9]{4}-[A-Z0-9]{4}/i);
  if (codeMatch?.[0]) {
    return codeMatch[0].toUpperCase();
  }

  return trimmed.toUpperCase();
}
