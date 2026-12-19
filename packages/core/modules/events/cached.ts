/**
 * Next.js cache wrappers for public event reads (DESIGN.md §10). Public pages never hit the
 * database per visitor: results are cached and tagged, and admin edits call
 * `updatePublicTags(eventTags.list, eventTags.bySlug(slug))` from @gdg/core/lib/public-cache (it reaches the public site's cache too).
 */
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@gdg/core/lib/db";
import { findLiveEvent, getChapterStats, getPublicEventBySlug, getSeatInfo, listPublicEvents } from "./queries";

export const eventTags = {
  list: "events",
  bySlug: (slug: string) => `event:${slug}`,
  seats: (id: string) => `event-seats:${id}`,
};

// The upcoming/past split depends on the clock, and nothing invalidates the list when an event ends,
// so these lists are cached for minutes: an event moves to "Past" shortly after it finishes.
export async function getUpcomingEvents(limit = 50) {
  "use cache";
  cacheLife("minutes");
  cacheTag(eventTags.list);
  return listPublicEvents(db, { when: "upcoming", now: new Date(), limit });
}

/** The soonest event that hasn't started yet (a live one is announced by the live banner instead). */
export async function getNextStartingEvent() {
  "use cache";
  cacheLife("minutes");
  cacheTag(eventTags.list);
  const now = new Date();
  const soon = await listPublicEvents(db, { when: "upcoming", now, limit: 6 });
  return soon.find((e) => e.startsAt > now && e.status !== "cancelled") ?? null;
}

export async function getPastEvents(limit = 50) {
  "use cache";
  cacheLife("minutes");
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

/** Short-lived: the banner should appear within a minute of an event starting and count check-ins as they happen. */
export async function getLiveEvent() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 300 });
  cacheTag(eventTags.list);
  return findLiveEvent(db, new Date());
}

export async function getStats() {
  "use cache";
  cacheLife("hours");
  cacheTag("stats");
  return getChapterStats(db);
}
