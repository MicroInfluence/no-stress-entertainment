export function formatNaira(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₦${safe.toLocaleString("en-NG")}`;
}

export function calculateServiceFee(subtotalNgn: number): number {
  if (subtotalNgn <= 0) return 0;
  // Transparent 5% service fee capped at ₦5,000 for true No Stress pricing
  return Math.min(Math.round(subtotalNgn * 0.05), 5000);
}

export const COMING_SOON_DATE = "COMING_SOON";

export function isComingSoonDate(raw?: string | null): boolean {
  const s = String(raw || "").trim();
  if (!s) return false;
  return s.toUpperCase() === COMING_SOON_DATE || /^coming\s*soon/i.test(s);
}

export function formatEventDate(isoDate: string): string {
  if (isComingSoonDate(isoDate)) return "Coming Soon";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatEventTime(isoDate: string): string {
  if (isComingSoonDate(isoDate)) return "Coming Soon";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-NG", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatEventMonthDay(isoDate: string): { month: string; day: string } {
  if (isComingSoonDate(isoDate)) return { month: "COMING", day: "SOON" };
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return { month: "COMING", day: "SOON" };
  const month = new Intl.DateTimeFormat("en-NG", { month: "short" })
    .format(date)
    .toUpperCase();
  const day = String(date.getDate()).padStart(2, "0");
  return { month, day };
}

export function formatDateTimeShort(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function generateTicketCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const pick = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `NSE-${pick(4)}-${pick(4)}`;
}

export function generatePaystackReference(): string {
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `NSE-PS-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export function generateMerchReference(): string {
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `NSE-MR-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export function generateMerchPickupCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const pick = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `MERCH-${pick(4)}-${pick(4)}`;
}

export const EVENT_VIBES = [
  "Parties",
  "Clubs",
  "Live Music",
  "Concerts",
  "VIP",
] as const;

export type EventVibe = (typeof EVENT_VIBES)[number];
