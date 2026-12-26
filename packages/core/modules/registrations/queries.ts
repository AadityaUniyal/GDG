import { and, desc, eq, sql } from "drizzle-orm";
import { events, registrations } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import { attendedEvent } from "./attended";

export async function getMyRegistration(db: DbOrTx, eventId: string, userId: string) {
  const [row] = await db
    .select({
      id: registrations.id,
      status: registrations.status,
      ticketCode: registrations.ticketCode,
      checkedInAt: registrations.checkedInAt,
      communityUrl: events.communityUrl,
    })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(and(eq(registrations.eventId, eventId), eq(registrations.userId, userId)))
    .limit(1);
  if (!row) return null;
  // The community group link is for confirmed pass holders only.
  return { ...row, communityUrl: row.status === "confirmed" ? row.communityUrl : null };
}

export async function listMyRegistrations(db: DbOrTx, userId: string) {
  return db
    .select({
      id: registrations.id,
      eventId: registrations.eventId,
      status: registrations.status,
      ticketCode: registrations.ticketCode,
      checkedInAt: registrations.checkedInAt,
      /** Door check-in or a counted online session: what "Attended" means everywhere in GDG Pass. */
      attended: sql<boolean>`${attendedEvent}`,
      // timezone: every list formats times in the event's own zone, like the ticket page does.
      event: { slug: events.slug, title: events.title, startsAt: events.startsAt, endsAt: events.endsAt, timezone: events.timezone, venue: events.venue, isOnline: events.isOnline, kind: events.kind, features: events.features },
    })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(eq(registrations.userId, userId))
    .orderBy(desc(events.startsAt));
}

/** One of the user's own tickets. The userId filter is the authorisation check. */
export async function getMyTicket(db: DbOrTx, registrationId: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(registrationId)) return null;
  const [row] = await db
    .select({
      id: registrations.id,
      status: registrations.status,
      ticketCode: registrations.ticketCode,
      checkedInAt: registrations.checkedInAt,
      title: events.title,
      slug: events.slug,
      startsAt: events.startsAt,
      endsAt: events.endsAt,
      timezone: events.timezone,
      venue: events.venue,
      isOnline: events.isOnline,
      meetingUrl: events.meetingUrl,
      features: events.features,
      communityUrl: events.communityUrl,
    })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(and(eq(registrations.id, registrationId), eq(registrations.userId, userId)))
    .limit(1);
  return row ?? null;
}
