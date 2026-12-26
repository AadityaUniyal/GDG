import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { resolveFeatures, resolveTheme } from "@gdg/core/db/schema";
import { getUserRoles } from "@gdg/core/lib/auth/rbac";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getEvent, getPublicEventBySlug } from "@gdg/core/modules/events";
import { canEditHub, getHubAccess, type HubAccess } from "@gdg/core/modules/hub";
import { hubTeamHref } from "@/lib/event-href";

/** What the hub knows about a visitor: the event access, or "signed_out" for someone not signed in. */
export type HubVisitorAccess = HubAccess | { kind: "none"; reason: "signed_out" };

/**
 * The hub always opens the way participants see it, for everyone: a team member who registered sees their own
 * participant hub, one who didn't sees the lobby. The team view (organiser tools, review queues, the Organise tab) is
 * opt-in: a cookie scoped to one hub's path, set from the Console ("Open as team") or the hub's own "Team view"
 * button, and only honoured for the event's real team. Actions keep checking the real access on the server.
 */
export const HUB_VIEW_COOKIE = "hub-view";

/**
 * The event behind a hub URL. Published events come from the shared cache. A draft is found only for its own team,
 * who prepare the hub before it goes public; everyone else gets null (a 404).
 */
export async function findHubEvent(slug: string, user: { id: string } | null) {
  const event = await getEvent(slug);
  if (event || !user) return event;
  const draft = await getPublicEventBySlug(db, slug, { includeDrafts: true });
  if (!draft) return null;
  const access = await getHubAccess(db, draft.id, user.id, await getUserRoles(user.id));
  return access.kind === "staff" ? draft : null;
}

/**
 * Everything an event hub page needs about the event and the visitor, once per request (the layout and the page
 * both ask). Any event can have a hub: it is switched on per event in the Console ("Give this event its own hub").
 * Events without one keep using their public page. Reads cookies: call inside <Suspense>.
 *
 * The hub is the event's front door: anyone may open /e/slug. Visitors who can't be inside yet (signed out, not
 * registered, waitlisted) see the lobby, which tells them about the event and takes registrations. The team sees the
 * participant side too unless they switched to the team view (HUB_VIEW_COOKIE).
 */
export const getHub = cache(async (slug: string) => {
  // Per-visitor and time-dependent (sessions, today's banner): always rendered at request time.
  await connection();
  const user = await getCurrentUser();
  const event = await findHubEvent(slug, user);
  if (!event) notFound();
  const features = resolveFeatures(event.features);
  const theme = resolveTheme(event.theme);
  const realAccess: HubVisitorAccess = user
    ? await getHubAccess(db, event.id, user.id, await getUserRoles(user.id))
    : { kind: "none", reason: "signed_out" };
  // A hub that is switched off sends people to the public page, but its team still gets in (to switch it back on).
  if (!features.hub && realAccess.kind !== "staff") redirect(`/events/${slug}`);
  let access: HubVisitorAccess = realAccess;
  let teamView = false;
  if (realAccess.kind === "staff") {
    // With the hub off there is no participant side to show, so the team lands in the team view.
    teamView = !features.hub || (await cookies()).get(HUB_VIEW_COOKIE)?.value === "team";
    if (!teamView) {
      access = realAccess.registrationId
        ? { kind: "participant", registrationId: realAccess.registrationId }
        : { kind: "none", reason: "not_registered" };
    }
  }
  return {
    event,
    theme,
    features,
    user,
    access,
    canEdit: access.kind !== "none" && canEditHub(access),
    isStaff: access.kind === "staff",
    /** Staff and participants: anyone who may see the inside of the hub. */
    inside: access.kind !== "none",
    /** The visitor's own access, whichever view they are in. */
    realAccess,
    /** A team member who switched to the team view. */
    teamView,
  };
});
export type Hub = Awaited<ReturnType<typeof getHub>>;

/**
 * For hub sub-pages: the hub for someone inside it. Visitors who can't be inside go to the lobby; a part that is
 * switched off is a 404.
 */
export async function requireHubPart(slug: string, part: "sessions" | "projects" | "tasks" | "leaderboard" | "organise") {
  const found = await getHub(slug);
  // The team's tools open the team view on the way in, so a bookmarked Organise link still works.
  if (part === "organise" && found.realAccess.kind === "staff" && !found.teamView) redirect(hubTeamHref(slug, `/e/${slug}/organise`));
  if (!found.inside || !found.user) redirect(`/e/${slug}`);
  const hub = { ...found, user: found.user };
  const f = hub.features;
  const on =
    part === "sessions"
      ? f.agenda
      : part === "projects"
        ? f.projects
        : part === "tasks"
          ? f.challenges
          : part === "leaderboard"
            ? f.leaderboard && (f.leaderboardVisibility !== "hidden" || hub.isStaff)
            : hub.isStaff;
  if (!on) notFound();
  return hub;
}

/** Brand colour classes for the event's colour (written out in full so Tailwind keeps them). */
export const HUB_COLOUR = {
  blue: { fill: "bg-g-blue", pastel: "bg-g-blue-pastel", text: "text-g-blue-text", ring: "ring-g-blue" },
  green: { fill: "bg-g-green", pastel: "bg-g-green-pastel", text: "text-g-green-text", ring: "ring-g-green" },
  yellow: { fill: "bg-g-yellow", pastel: "bg-g-yellow-pastel", text: "text-g-yellow-text", ring: "ring-g-yellow" },
  red: { fill: "bg-g-red", pastel: "bg-g-red-pastel", text: "text-g-red-text", ring: "ring-g-red" },
} as const;
