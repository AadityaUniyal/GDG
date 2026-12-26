import { and, asc, desc, eq, gte, inArray, lt, ne, sql } from "drizzle-orm";
import { eventSessions, events, registrations, sessionSpeakers, speakers, users } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";

/** Fields safe to show to anonymous visitors. Note: no meetingUrl. */
const publicEventColumns = {
  id: events.id,
  slug: events.slug,
  title: events.title,
  summary: events.summary,
  kind: events.kind,
  status: events.status,
  startsAt: events.startsAt,
  endsAt: events.endsAt,
  timezone: events.timezone,
  venue: events.venue,
  isOnline: events.isOnline,
  coverImageKey: events.coverImageKey,
  /** Card colour, banner template, emoji and optional banner photo link (the Console's "Look" step). */
  theme: events.theme,
  capacity: events.capacity,
  confirmedCount: events.confirmedCount,
  waitlistEnabled: events.waitlistEnabled,
  registrationOpensAt: events.registrationOpensAt,
  registrationClosesAt: events.registrationClosesAt,
  level: events.level,
  topics: events.topics,
  /** Which hub parts are on (no secrets: just switches). */
  features: events.features,
};

export type PublicEvent = Awaited<ReturnType<typeof listPublicEvents>>[number];

export async function listPublicEvents(
  db: DbOrTx,
  opts: { when: "upcoming" | "past"; now: Date; limit?: number },
) {
  const base = ne(events.status, "draft");
  const timeFilter = opts.when === "upcoming" ? gte(events.endsAt, opts.now) : lt(events.endsAt, opts.now);
  return db
    .select({
      ...publicEventColumns,
      resourceCount: sql<number>`(select count(*)::int from "event_resources" er where er."event_id" = "events"."id")`,
    })
    .from(events)
    .where(and(base, timeFilter))
    .orderBy(opts.when === "upcoming" ? asc(events.startsAt) : desc(events.startsAt))
    .limit(opts.limit ?? 50);
}

/** `includeDrafts` is only for the event's own team (the hub, before publishing): never for public pages. */
export async function getPublicEventBySlug(db: DbOrTx, slug: string, opts: { includeDrafts?: boolean } = {}) {
  const [event] = await db
    .select({ ...publicEventColumns, bodyMd: events.bodyMd, registrationForm: events.registrationForm, externalUrl: events.externalUrl, interestFormUrl: events.interestFormUrl, prepMd: events.prepMd })
    .from(events)
    .where(opts.includeDrafts ? eq(events.slug, slug) : and(eq(events.slug, slug), ne(events.status, "draft")))
    .limit(1);
  if (!event) return null;

  // Named columns: Meet and recording links stay out of this public, cached payload (the hub reads them itself).
  const agenda = await db
    .select({
      id: eventSessions.id,
      eventId: eventSessions.eventId,
      title: eventSessions.title,
      description: eventSessions.description,
      room: eventSessions.room,
      startsAt: eventSessions.startsAt,
      endsAt: eventSessions.endsAt,
    })
    .from(eventSessions)
    .where(eq(eventSessions.eventId, event.id))
    .orderBy(asc(eventSessions.startsAt));

  const sessionIds = agenda.map((s) => s.id);
  const speakerRows = sessionIds.length
    ? await db
        .select({
          sessionId: sessionSpeakers.sessionId,
          id: speakers.id,
          name: speakers.name,
          title: speakers.title,
          org: speakers.org,
        })
        .from(sessionSpeakers)
        .innerJoin(speakers, eq(speakers.id, sessionSpeakers.speakerId))
        .where(inArray(sessionSpeakers.sessionId, sessionIds))
    : [];

  return {
    ...event,
    agenda: agenda.map((s) => ({ ...s, speakers: speakerRows.filter((sp) => sp.sessionId === s.id) })),
  };
}

export async function getSeatInfo(db: DbOrTx, eventId: string) {
  const [row] = await db
    .select({
      capacity: events.capacity,
      confirmedCount: events.confirmedCount,
      waitlistEnabled: events.waitlistEnabled,
      // Fully qualified on purpose: Drizzle renders ${col} inside sql`` without its table name,
      // which silently changed this to registrations.event_id = registrations.id (always false).
      waitlisted: sql<number>`(select count(*)::int from "registrations" r
        where r."event_id" = "events"."id" and r."status" = 'waitlisted')`,
    })
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1);
  return row ?? null;
}

/** The event happening right now (started, not ended, not cancelled), with its live check-in count. */
export async function findLiveEvent(db: DbOrTx, now: Date) {
  const [row] = await db
    .select({
      slug: events.slug,
      title: events.title,
      venue: events.venue,
      isOnline: events.isOnline,
      endsAt: events.endsAt,
      features: events.features,
      checkedIn: sql<number>`(select count(*)::int from "registrations" r
        where r."event_id" = "events"."id" and r."checked_in_at" is not null)`,
    })
    .from(events)
    .where(and(ne(events.status, "draft"), ne(events.status, "cancelled"), lt(events.startsAt, now), gte(events.endsAt, now)))
    .orderBy(asc(events.startsAt))
    .limit(1);
  return row ?? null;
}

/** Real numbers for the home page "at a glance" strip, counted rather than typed by hand. */
export async function getChapterStats(db: DbOrTx) {
  const [row] = await db
    .select({
      members: sql<number>`(select count(*)::int from ${users} where ${users.deletedAt} is null)`,
      // "Events run": ones that have actually started, not upcoming or cancelled ones.
      events: sql<number>`(select count(*)::int from ${events} where ${events.status} not in ('draft', 'cancelled') and ${events.startsAt} <= now())`,
      checkIns: sql<number>`(select count(*)::int from ${registrations} where ${registrations.checkedInAt} is not null)`,
    })
    .from(sql`(select 1) as one`);
  return row;
}
