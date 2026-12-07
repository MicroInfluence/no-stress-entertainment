import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

type PortalKind = "public" | "organizer" | "admin";

function detectPortal(hostHeader: string | null): PortalKind {
  if (!hostHeader) return "public";
  const hostname = hostHeader.trim().toLowerCase().split(":")[0];
  if (hostname.startsWith("organizers.") || hostname.startsWith("organizer.")) {
    return "organizer";
  }
  if (hostname.startsWith("admin.")) {
    return "admin";
  }
  return "public";
}

function getSubdomainOrigin(target: PortalKind, hostHeader: string | null): string {
  const raw = (hostHeader || "localhost:3000").trim().toLowerCase();
  const [hostname, port = ""] = raw.split(":");

  const isLocal =
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1" ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
    Boolean(port);

  const baseDomain =
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1" ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)
      ? "localhost"
      : hostname.replace(/^(www|organizers|organizer|admin)\./, "");

  const protocol = isLocal ? "http" : "https";
  const portSuffix = port ? `:${port}` : "";

  if (target === "organizer") return `${protocol}://organizers.${baseDomain}${portSuffix}`;
  if (target === "admin") return `${protocol}://admin.${baseDomain}${portSuffix}`;
  return `${protocol}://${baseDomain}${portSuffix}`;
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = request.headers.get("host");
  const portal = detectPortal(host);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nse-portal", portal);

  // 1. Dedicated Organizer Subdomain (e.g. organizers.nostressentertainment.com / organizers.localhost:3000)
  if (portal === "organizer") {
    if (pathname === "/organizer") {
      return NextResponse.redirect(new URL(`/${search}`, request.url));
    }
    if (pathname === "/reset-password") {
      return applySecurityHeaders(
        NextResponse.next({
          request: { headers: requestHeaders },
        })
      );
    }
    if (pathname === "/") {
      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname = "/organizer";
      return applySecurityHeaders(
        NextResponse.rewrite(rewriteUrl, {
          request: { headers: requestHeaders },
        })
      );
    }
    // Keep organizer subdomain strictly isolated to Organizer Studio
    return NextResponse.redirect(new URL("/", request.url));
  }

  // 2. Dedicated Admin Subdomain (e.g. admin.nostressentertainment.com / admin.localhost:3000)
  if (portal === "admin") {
    if (pathname === "/admin") {
      return NextResponse.redirect(new URL(`/${search}`, request.url));
    }
    if (pathname === "/reset-password") {
      return applySecurityHeaders(
        NextResponse.next({
          request: { headers: requestHeaders },
        })
      );
    }
    if (pathname === "/") {
      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname = "/admin";
      return applySecurityHeaders(
        NextResponse.rewrite(rewriteUrl, {
          request: { headers: requestHeaders },
        })
      );
    }
    // Keep admin subdomain strictly isolated to Admin Command Center
    return NextResponse.redirect(new URL("/", request.url));
  }

  // 3. Public Storefront (e.g. nostressentertainment.com / localhost:3000)
  // Block /organizer and /admin on the main site and route them to their dedicated subdomains
  if (pathname === "/organizer" || pathname.startsWith("/organizer/")) {
    const targetOrigin = getSubdomainOrigin("organizer", host);
    return NextResponse.redirect(`${targetOrigin}/${search}`);
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const targetOrigin = getSubdomainOrigin("admin", host);
    return NextResponse.redirect(`${targetOrigin}/${search}`);
  }

  return applySecurityHeaders(
    NextResponse.next({
      request: { headers: requestHeaders },
    })
  );
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|images|favicon\\.ico|robots\\.txt|sitemap\\.xml|manifest\\.webmanifest|opengraph-image|twitter-image|icon|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|xml|txt|webmanifest)$).*)",
  ],
};
