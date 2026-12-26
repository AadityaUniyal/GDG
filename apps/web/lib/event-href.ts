/**
 * Where an event's links go: always its public page. That page tells people about the event and how to join (the
 * Google Form, then portal registration); it never opens the event portal. People reach the portal (/e/slug) from
 * their dashboard once registered. `features` stays in the signature so callers don't change.
 */
export function eventHref(e: { slug: string; features?: unknown }) {
  return `/events/${e.slug}`;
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
