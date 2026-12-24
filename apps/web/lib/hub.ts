import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { resolveFeatures, resolveTheme } from "@gdg/core/db/schema";
import { getUserRoles } from "@gdg/core/lib/auth/rbac";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getEvent } from "@gdg/core/modules/events";
import { canEditHub, getHubAccess, type HubAccess } from "@gdg/core/modules/hub";

/** What the hub knows about a visitor: the event access, or "signed_out" for someone not signed in. */
export type HubVisitorAccess = HubAccess | { kind: "none"; reason: "signed_out" };

/**
 * Everything an event hub page needs about the event and the visitor, once per request (the layout and the page
 * both ask). Any event can have a hub: it is switched on per event in the Console ("Give this event its own hub").
 * Events without one keep using their public page. Reads cookies: call inside <Suspense>.
 *
 * The hub is the event's front door: anyone may open /e/slug. Visitors who can't be inside yet (signed out, not
 * registered, waitlisted) see the lobby, which tells them about the event and takes registrations.
 */
export const getHub = cache(async (slug: string) => {
  // Per-visitor and time-dependent (sessions, today's banner): always rendered at request time.
  await connection();
  const event = await getEvent(slug);
  if (!event) notFound();
  const features = resolveFeatures(event.features);
  if (!features.hub) redirect(`/events/${slug}`);
  const theme = resolveTheme(event.theme);
  const user = await getCurrentUser();
  const access: HubVisitorAccess = user
    ? await getHubAccess(db, event.id, user.id, await getUserRoles(user.id))
    : { kind: "none", reason: "signed_out" };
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
  };
});
export type Hub = Awaited<ReturnType<typeof getHub>>;

/**
 * For hub sub-pages: the hub for someone inside it. Visitors who can't be inside go to the lobby; a part that is
 * switched off is a 404.
 */
export async function requireHubPart(slug: string, part: "sessions" | "projects" | "tasks" | "leaderboard" | "organise") {
  const found = await getHub(slug);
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
