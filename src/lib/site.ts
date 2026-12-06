export const SITE_NAME = "No Stress Entertainment";
export const SITE_SHORT_NAME = "NSE";
export const SITE_TAGLINE = "Live Nights. Zero Stress.";
export const SITE_DESCRIPTION =
  "Discover concerts, rooftop nights, stand-up comedy, and VIP galas across Lagos and Bayelsa. Book seamlessly and walk straight in with instant scannable QR e-tickets.";

export function getSiteUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, "");
  }

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim();
  if (rootDomain) {
    const clean = rootDomain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    const isLocal = clean.startsWith("localhost") || clean.startsWith("127.0.0.1");
    return `${isLocal ? "http" : "https"}://${clean}`;
  }

  return "http://localhost:3000";
}

export function getAbsoluteUrl(path = "/"): string {
  const base = getSiteUrl();
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}
