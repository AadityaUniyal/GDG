import { NextResponse, type NextRequest } from "next/server";

/**
 * Signed-out visitors to /app/* and to an event hub's inside pages (/e/<slug>/tasks and the like) go to the site's
 * sign-in with ?next=, so they land back on the page they asked for (requireUser() redirects to a bare /login, and the
 * hub would drop them in its lobby). The hub's lobby itself, /e/<slug>, stays public. The login form checks `next`
 * with safeNext().
 *
 * Only a cheap cookie-presence check: no DB call here. A stale or forged cookie passes this and is still caught by
 * requireUser() on the page. Better Auth's default session cookie is `better-auth.session_token`, with a
 * `__Secure-` prefix on HTTPS (same lookup as getSessionCookie in better-auth/cookies, which this app doesn't depend on).
 */
const SESSION_COOKIES = ["__Secure-better-auth.session_token", "better-auth.session_token"];

export function proxy(request: NextRequest) {
  // Only page loads. Server actions (POST) keep their own requireUser() check, and a 307 would replay the POST to /login.
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();
  if (SESSION_COOKIES.some((name) => request.cookies.get(name)?.value)) return NextResponse.next();

  const target = request.nextUrl.clone();
  target.searchParams.delete("_rsc"); // the client router's cache-busting param, not part of the page's address
  const next = target.pathname + target.search;
  // Same host as the request, so Next sends a relative Location ("/login?next=…"): in production /app is rewritten from
  // the public site, so the browser resolves it against the site's origin, like requireUser()'s redirect("/login").
  // With SITE_URL set (production), go straight to the public site's sign-in, whatever host this app sees.
  const login = new URL("/login", process.env.SITE_URL || request.url);
  login.searchParams.set("next", next);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/app", "/app/:path*", "/e/:slug/(sessions|tasks|leaderboard|projects|organise|card)", "/e/:slug/(sessions|tasks|leaderboard|projects|organise)/:path*"],
};
