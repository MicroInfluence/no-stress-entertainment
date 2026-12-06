export type PortalKind = "public" | "organizer" | "admin";

export function resolvePortalFromHost(rawHost: string | null | undefined): PortalKind {
  if (!rawHost) return "public";
  const hostname = rawHost.trim().toLowerCase().split(":")[0];

  if (hostname.startsWith("organizers.") || hostname.startsWith("organizer.")) {
    return "organizer";
  }
  if (hostname.startsWith("admin.")) {
    return "admin";
  }
  return "public";
}

function extractBaseDomainAndPort(rawHost: string | null | undefined): {
  baseDomain: string;
  port: string;
  isLocal: boolean;
} {
  const configuredRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "nostressentertainment.com")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0];

  if (!rawHost) {
    const [cfgHost, cfgPort = ""] = configuredRoot.split(":");
    const isCfgLocal = cfgHost === "localhost" || cfgHost === "127.0.0.1";
    return { baseDomain: cfgHost, port: cfgPort, isLocal: isCfgLocal };
  }

  const trimmed = rawHost.trim().toLowerCase();
  const [hostname, port = ""] = trimmed.split(":");

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1"
  ) {
    return { baseDomain: "localhost", port, isLocal: true };
  }

  // Plain LAN IPv4 fallback: map subdomains onto localhost with same port
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    return { baseDomain: "localhost", port, isLocal: true };
  }

  const stripped = hostname.replace(/^(www|organizers|organizer|admin)\./, "");
  return {
    baseDomain: stripped || configuredRoot.split(":")[0],
    port,
    isLocal: Boolean(port),
  };
}

export function buildPortalUrl(
  target: PortalKind,
  currentHost?: string | null,
  pathname = "/"
): string {
  const { baseDomain, port, isLocal } = extractBaseDomainAndPort(currentHost);
  const protocol = isLocal ? "http" : "https";
  const portSuffix = port ? `:${port}` : "";
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;

  let targetHost = baseDomain;
  if (target === "organizer") {
    targetHost = `organizers.${baseDomain}`;
  } else if (target === "admin") {
    targetHost = `admin.${baseDomain}`;
  }

  return `${protocol}://${targetHost}${portSuffix}${normalizedPath}`;
}

export function getPortalDisplayDomain(
  target: PortalKind,
  currentHost?: string | null
): string {
  const { baseDomain, port } = extractBaseDomainAndPort(currentHost);
  const portSuffix = port ? `:${port}` : "";
  if (target === "organizer") return `organizers.${baseDomain}${portSuffix}`;
  if (target === "admin") return `admin.${baseDomain}${portSuffix}`;
  return `${baseDomain}${portSuffix}`;
}
