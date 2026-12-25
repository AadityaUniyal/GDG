import { connection, NextResponse } from "next/server";
import { getUserRoles } from "@gdg/core/lib/auth/rbac";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getEvent } from "@gdg/core/modules/events";
import { getHubAccess } from "@gdg/core/modules/hub";
import { hubTeamTarget } from "@/lib/event-href";
import { HUB_VIEW_COOKIE } from "@/lib/hub";

/**
 * /e/<slug>/team[?to=<path in this hub>]: the Console's way into a hub's team view. The hub opens the way participants
 * see it for everyone; this turns the team view on for the event's real team (a cookie on the hub's path, for a
 * working day) and goes on to `to`. Anyone else just lands on the hub. `to` must stay inside this hub.
 */
export async function GET(req: Request, { params }: RouteContext<"/e/[slug]/team">) {
  await connection();
  const { slug } = await params;
  const url = new URL(req.url);
  const base = `/e/${slug}`;
  const to = hubTeamTarget(slug, url.searchParams.get("to"));

  const user = await getCurrentUser();
  if (!user) return Response.redirect(new URL(`/login?next=${encodeURIComponent(`${base}/team${url.search}`)}`, url), 303);
  const event = await getEvent(slug);
  if (!event) return new Response("Not found", { status: 404 });
  const access = await getHubAccess(db, event.id, user.id, await getUserRoles(user.id));
  if (access.kind !== "staff") return Response.redirect(new URL(base, url), 303);

  const res = NextResponse.redirect(new URL(to, url), 303);
  res.cookies.set(HUB_VIEW_COOKIE, "team", { path: base, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 });
  return res;
}
