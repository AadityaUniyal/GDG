import { resolveFeatures } from "@gdg/core/db/schema/event-settings";

/**
 * Where an event's links go. An event with its own hub opens straight into it (/e/slug): the hub's lobby welcomes
 * visitors and takes registrations, and the inside opens for participants and the team. Every other event keeps its
 * public page.
 */
export function eventHref(e: { slug: string; features?: unknown }) {
  return resolveFeatures(e.features).hub ? `/e/${e.slug}` : `/events/${e.slug}`;
}
