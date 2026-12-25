import { resolveFeatures } from "@gdg/core/db/schema/event-settings";

/**
 * Where an event's links go. An event with its own hub opens straight into it (/e/slug): the hub's lobby welcomes
 * visitors and takes registrations, and the inside opens for participants and the team. Every other event keeps its
 * public page.
 */
export function eventHref(e: { slug: string; features?: unknown }) {
  return resolveFeatures(e.features).hub ? `/e/${e.slug}` : `/events/${e.slug}`;
}

/**
 * Opens an event's hub in the team view (organiser tools), then goes to `to`, a path inside that hub. Only the
 * event's team gets the team view; anyone else just lands on the hub. Use it for links from the Console: every other
 * link into a hub opens it the way participants see it.
 */
export function hubTeamHref(slug: string, to?: string) {
  return `/e/${slug}/team${to ? `?to=${encodeURIComponent(to)}` : ""}`;
}

/** Where /e/<slug>/team may go on to: a path inside that one hub, never anywhere else (open-redirect guard). */
export function hubTeamTarget(slug: string, wanted: string | null) {
  const base = `/e/${slug}`;
  if (!wanted || /\\|\/\/|\.\./.test(wanted)) return base;
  return wanted === base || wanted.startsWith(`${base}/`) || wanted.startsWith(`${base}?`) ? wanted : base;
}
