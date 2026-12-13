/**
 * Next.js cache wrappers for public event reads (DESIGN.md §10). Public pages never hit the
 * database per visitor: results are cached and tagged, and admin edits call
 * `revalidateTag(eventTags.list)` / `revalidateTag(eventTags.bySlug(slug))`.
 */
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@gdg/core/lib/db";
import { getChapterStats, getPublicEventBySlug, getSeatInfo, listPublicEvents } from "./queries";

export const eventTags = {
  list: "events",
  bySlug: (slug: string) => `event:${slug}`,
  seats: (id: string) => `event-seats:${id}`,
};

export async function getUpcomingEvents(limit = 50) {
  "use cache";
  cacheLife("hours");
  cacheTag(eventTags.list);
  return listPublicEvents(db, { when: "upcoming", now: new Date(), limit });
}

export async function getPastEvents(limit = 50) {
  "use cache";
  cacheLife("hours");
  cacheTag(eventTags.list);
  return listPublicEvents(db, { when: "past", now: new Date(), limit });
}

export async function getEvent(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(eventTags.list, eventTags.bySlug(slug));
  return getPublicEventBySlug(db, slug);
}

/** Short-lived on purpose: seat counts change during a registration rush. */
export async function getSeats(eventId: string) {
  "use cache";
  cacheLife({ stale: 5, revalidate: 5, expire: 60 });
  cacheTag(eventTags.seats(eventId));
  return getSeatInfo(db, eventId);
}

export async function getStats() {
  "use cache";
  cacheLife("hours");
  cacheTag("stats");
  return getChapterStats(db);
}
