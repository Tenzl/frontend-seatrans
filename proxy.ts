import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "./src/shared/security/content-security-policy";

export function proxy(request: NextRequest) {
  let pathname = request.nextUrl.pathname;
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (/^\/admin(?:\/|$)/i.test(pathname))
    return new NextResponse(null, { status: 404 });
  if (
    /author(?:signature|header)|^\/(?:signature|BL|tinymce)(?:\/|$)|^\/templates\/quote\.html(?:\/|$)/i.test(
      pathname,
    )
  )
    return new NextResponse(null, { status: 404 });
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(
    nonce,
    process.env.NODE_ENV !== "production",
  );
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()",
  );
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/tinymce/:path*",
    "/signature/:path*",
    "/BL/:path*",
    "/templates/:path*",
    "/landing-image/:path*",
    "/((?!api/|_next/static/|_next/image/|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpe?g|webp|svg|gif|ico|woff2?|ttf|css|js|mjs|map)$).*)",
  ],
};
