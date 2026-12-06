export const SITE_NAME = "No Stress Entertainment";
export const SITE_SHORT_NAME = "NSE";
export const SITE_TAGLINE = "Live Nights. Zero Stress.";
export const SITE_DESCRIPTION =
  "Discover concerts, rooftop nights, stand-up comedy, and VIP experiences across Nigeria. Book seamlessly and walk straight in with instant scannable QR e-tickets.";

export const NIGERIA_CITIES = [
  "Abuja",
  "Bayelsa",
  "Benin City",
  "Calabar",
  "Enugu",
  "Ibadan",
  "Kano",
  "Lagos",
  "Owerri",
  "Port Harcourt",
  "Uyo",
  "Warri",
] as const;

function normalizeOrigin(raw: string, fallbackProto = "https"): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const isLocal =
    trimmed.startsWith("localhost") ||
    trimmed.startsWith("127.0.0.1") ||
    /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(trimmed);
  return `${isLocal ? "http" : fallbackProto}://${trimmed}`;
}

function isLocalOrigin(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(url);
}

export function getSiteUrl(requestHost?: string | null, requestProto?: string | null): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl) && !isLocalOrigin(envUrl)) {
    return envUrl.replace(/\/+$/, "");
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return normalizeOrigin(vercelProd, "https");
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return normalizeOrigin(vercelUrl, "https");
  }

  if (requestHost) {
    const cleanHost = requestHost.trim();
    if (cleanHost) {
      const proto = requestProto?.split(",")[0]?.trim() || "https";
      return normalizeOrigin(cleanHost, proto);
    }
  }

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim();
  if (rootDomain && !isLocalOrigin(normalizeOrigin(rootDomain))) {
    return normalizeOrigin(rootDomain, "https");
  }

  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, "");
  }

  return "http://localhost:3000";
}

export function getAbsoluteUrl(
  path = "/",
  requestHost?: string | null,
  requestProto?: string | null
): string {
  const base = getSiteUrl(requestHost, requestProto);
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}
