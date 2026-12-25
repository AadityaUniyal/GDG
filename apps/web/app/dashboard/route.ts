import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@gdg/core/lib/auth/server";
import { getUserRoles } from "@gdg/core/lib/auth/rbac";
import { dashboardFor } from "@gdg/core/lib/auth/permissions";

/**
 * The "Dashboard" button and the default after sign-in. Staff (anyone who can open the Console) land in
 * the Console; everyone else lands in GDG Pass. Signed-out visitors are sent to sign in first.
 * Straight after sign-in (?from=signin) staff are asked instead: Console or GDG Pass (/continue).
 * Staff still reach GDG Pass from the Console's "Open GDG Pass" link.
 */
export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const fromSignIn = request.nextUrl.searchParams.get("from") === "signin";
  let target = "/login?next=%2Fdashboard";
  if (session) {
    const home = dashboardFor(await getUserRoles(session.user.id));
    target = home === "/admin" && fromSignIn ? "/continue" : home;
  }
  const res = NextResponse.redirect(new URL(target, request.url));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
