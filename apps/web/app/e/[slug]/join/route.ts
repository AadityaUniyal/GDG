import { connection } from "next/server";
import { resolveFeatures } from "@gdg/core/db/schema";
import { getUserRoles } from "@gdg/core/lib/auth/rbac";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getEvent } from "@gdg/core/modules/events";
import { featuredSession, getHubAccess, listHubSessions } from "@gdg/core/modules/hub";

/**
 * /e/<slug>/join[?s=<session id>]: a stable link that always opens the right call (Meet, Zoom, Teams or whatever the organisers pasted). Calendar entries and
 * reminders point here, so a changed meeting link never strands anyone. The event's team goes straight to the call;
 * confirmed participants go to the "Verify your GDG Pass" screen first; everyone else lands on the hub, which explains why.
 */
export async function GET(req: Request, { params }: RouteContext<"/e/[slug]/join">) {
  await connection();
  const { slug } = await params;
  const url = new URL(req.url);
  const hub = new URL(`/e/${slug}`, url);
  const event = await getEvent(slug);
  if (!event || !resolveFeatures(event.features).hub) return new Response("Not found", { status: 404 });

  const user = await getCurrentUser();
  if (!user) return Response.redirect(new URL(`/login?next=${encodeURIComponent(`/e/${slug}/join${url.search}`)}`, url), 303);
  const access = await getHubAccess(db, event.id, user.id, await getUserRoles(user.id));
  if (access.kind === "none") return Response.redirect(hub, 303);

  const sessions = await listHubSessions(db, event.id);
  const now = new Date();
  const wanted = url.searchParams.get("s");
  const session = (wanted && sessions.find((s) => s.id === wanted)) || featuredSession(sessions, now);
  if (!session) return Response.redirect(new URL(`/e/${slug}/sessions`, url), 303);
  // The event's team goes straight through, any time, so a host can open the call early.
  if (access.kind === "staff" && session.joinUrl) return Response.redirect(session.joinUrl, 303);
  // Participants verify their GDG Pass first (/e/slug/verify); that screen explains the timing if the call isn't open.
  return Response.redirect(new URL(`/e/${slug}/verify?s=${session.id}`, url), 303);
}
