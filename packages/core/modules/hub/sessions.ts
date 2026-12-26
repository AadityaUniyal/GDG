import "server-only";
/**
 * Sessions and attendance, managed from the hub, so an event-only organiser can run the whole agenda without the
 * Console: add, edit and remove sessions (with their meeting link), see who attended each one, mark someone present
 * and undo a mark. Callers check permission with `requireHubStaff`; every change is audited in its transaction.
 */
import { and, asc, eq, inArray, notExists, sql } from "drizzle-orm";
import { z } from "zod";
import {
  events,
  eventSessions,
  pointsLedger,
  registrations,
  resolveFeatures,
  sessionAttendance,
  sessionSpeakers,
  speakers,
  users,
} from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";
import { UserFacingError } from "@gdg/core/lib/errors";
import { clearBannerButtons } from "@gdg/core/modules/events/banner-cta";
import { applySessionLinks, sessionHubInputSchema } from "./manage";

export const MAX_HUB_SESSIONS = 40;

/** One form for a session: what it is, when, and how people join. Times arrive already converted from IST. */
export const sessionFormSchema = sessionHubInputSchema
  .extend({
    title: z.string().trim().min(2, "Give the session a title").max(120),
    description: z.string().trim().max(500).default(""),
    startsAt: z.date({ message: "Pick when the session starts" }),
    endsAt: z.date({ message: "Pick when the session ends" }),
  })
  .refine((s) => s.endsAt > s.startsAt, { path: ["endsAt"], message: "The session has to end after it starts" });
export type SessionForm = z.output<typeof sessionFormSchema>;

async function eventWindow(tx: DbOrTx, eventId: string) {
  const [event] = await tx.select({ startsAt: events.startsAt, endsAt: events.endsAt }).from(events).where(eq(events.id, eventId)).for("update").limit(1);
  if (!event) throw new UserFacingError("That event no longer exists.");
  return event;
}

function assertInside(event: { startsAt: Date; endsAt: Date }, input: { startsAt: Date; endsAt: Date }) {
  if (input.startsAt < event.startsAt || input.endsAt > event.endsAt) {
    throw new UserFacingError("The session has to fit inside the event's own start and end times.");
  }
}

export async function createHubSession(db: Db, actorId: string, eventId: string, input: SessionForm) {
  return db.transaction(async (tx) => {
    assertInside(await eventWindow(tx, eventId), input);
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(eventSessions).where(eq(eventSessions.eventId, eventId));
    if (n >= MAX_HUB_SESSIONS) throw new UserFacingError(`An event can have at most ${MAX_HUB_SESSIONS} sessions.`);
    const [row] = await tx
      .insert(eventSessions)
      .values({
        eventId,
        title: input.title,
        description: input.description || null,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        meetUrl: input.meet,
        recordingUrl: input.recordingUrl,
        liveOverride: input.live === "auto" ? null : input.live === "live",
      })
      .returning({ id: eventSessions.id });
    await audit(tx, { actorId, action: "hub.session.add", entity: "event", entityId: eventId, after: { sessionId: row.id, title: input.title } });
    return row.id;
  });
}

/** Edits everything about a session in one go. A meeting link change near the start still posts the pinned note. */
export async function editHubSession(db: Db, actorId: string, eventId: string, sessionId: string, input: SessionForm) {
  return db.transaction(async (tx) => {
    assertInside(await eventWindow(tx, eventId), input);
    const [before] = await tx
      .update(eventSessions)
      .set({ title: input.title, description: input.description || null, startsAt: input.startsAt, endsAt: input.endsAt })
      .where(and(eq(eventSessions.id, sessionId), eq(eventSessions.eventId, eventId)))
      .returning({ id: eventSessions.id });
    if (!before) throw new UserFacingError("That session no longer exists.");
    await audit(tx, {
      actorId,
      action: "hub.session.edit",
      entity: "event",
      entityId: eventId,
      after: { sessionId, title: input.title, startsAt: input.startsAt.toISOString(), endsAt: input.endsAt.toISOString() },
    });
    return applySessionLinks(tx, actorId, eventId, sessionId, input);
  });
}

/**
 * Removes a session. Its attendance goes with it (cascade), and so do the attendance points those marks gave, so
 * the leaderboard never keeps points for a session that no longer exists.
 */
export async function removeHubSession(db: Db, actorId: string, eventId: string, sessionId: string) {
  return db.transaction(async (tx) => {
    const marks = tx.select({ id: sessionAttendance.id }).from(sessionAttendance).where(eq(sessionAttendance.sessionId, sessionId));
    const dropped = await tx
      .delete(pointsLedger)
      .where(and(eq(pointsLedger.eventId, eventId), eq(pointsLedger.source, "attendance"), inArray(pointsLedger.sourceId, marks)))
      .returning({ id: pointsLedger.id });
    const [row] = await tx
      .delete(eventSessions)
      .where(and(eq(eventSessions.id, sessionId), eq(eventSessions.eventId, eventId)))
      .returning({ title: eventSessions.title });
    if (!row) throw new UserFacingError("That session was already removed.");
    // Speakers nobody lists any more (and not tied to a member account) go too, as on the Console agenda.
    await tx
      .delete(speakers)
      .where(and(sql`${speakers.userId} is null`, notExists(tx.select({ x: sql`1` }).from(sessionSpeakers).where(eq(sessionSpeakers.speakerId, speakers.id)))));
    await clearBannerButtons(tx, eventId, `session:${sessionId}`);
    await audit(tx, { actorId, action: "hub.session.remove", entity: "event", entityId: eventId, before: { sessionId, title: row.title, pointsRemoved: dropped.length } });
  });
}

/* ───────────────────────── Attendance ───────────────────────── */

/** Who marked themselves (or was marked) present at each session, plus how many confirmed participants there are. */
export async function listAttendance(db: DbOrTx, eventId: string) {
  const [rows, [{ confirmed }]] = await Promise.all([
    db
      .select({
        id: sessionAttendance.id,
        sessionId: sessionAttendance.sessionId,
        by: sessionAttendance.by,
        markedAt: sessionAttendance.markedAt,
        verifiedAt: sessionAttendance.verifiedAt,
        ticketCode: registrations.ticketCode,
        name: users.name,
        email: users.email,
      })
      .from(sessionAttendance)
      .innerJoin(eventSessions, eq(eventSessions.id, sessionAttendance.sessionId))
      .innerJoin(registrations, eq(registrations.id, sessionAttendance.registrationId))
      .innerJoin(users, eq(users.id, registrations.userId))
      .where(eq(eventSessions.eventId, eventId))
      .orderBy(asc(users.name)),
    db
      .select({ confirmed: sql<number>`count(*)::int` })
      .from(registrations)
      .where(and(eq(registrations.eventId, eventId), eq(registrations.status, "confirmed"))),
  ]);
  const bySession = new Map<string, typeof rows>();
  for (const r of rows) bySession.set(r.sessionId, [...(bySession.get(r.sessionId) ?? []), r]);
  return { bySession, confirmed };
}

/** Who came to which session, by user (the leaderboard's check dots). Confirmed registrations only. */
export async function attendanceByUser(db: DbOrTx, eventId: string) {
  const rows = await db
    .select({ userId: registrations.userId, sessionId: sessionAttendance.sessionId })
    .from(sessionAttendance)
    .innerJoin(eventSessions, eq(eventSessions.id, sessionAttendance.sessionId))
    .innerJoin(registrations, eq(registrations.id, sessionAttendance.registrationId))
    .where(and(eq(eventSessions.eventId, eventId), eq(registrations.status, "confirmed")));
  const byUser = new Map<string, Set<string>>();
  for (const r of rows) byUser.set(r.userId, (byUser.get(r.userId) ?? new Set()).add(r.sessionId));
  return byUser;
}

export const markPresentSchema = z.object({ email: z.string().trim().toLowerCase().email("Enter the participant's account email") });

/**
 * An organiser marks someone present (for example, they were there but the button failed them). Any time, not
 * only during the session; worth the same attendance points as marking it yourself.
 */
export async function markPresent(db: Db, actorId: string, eventId: string, sessionId: string, email: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ title: eventSessions.title, features: events.features, registrationId: registrations.id, userId: users.id, name: users.name })
      .from(eventSessions)
      .innerJoin(events, eq(events.id, eventSessions.eventId))
      .innerJoin(users, eq(users.email, email))
      .leftJoin(registrations, and(eq(registrations.eventId, eventSessions.eventId), eq(registrations.userId, users.id), eq(registrations.status, "confirmed")))
      .where(and(eq(eventSessions.id, sessionId), eq(eventSessions.eventId, eventId)))
      .limit(1);
    if (!row) throw new UserFacingError("No account uses that email, or the session was removed.");
    if (!row.registrationId) throw new UserFacingError(`${row.name} doesn't have a confirmed place at this event.`);
    const [mark] = await tx
      .insert(sessionAttendance)
      .values({ sessionId, registrationId: row.registrationId, by: "organiser", markedBy: actorId })
      .onConflictDoNothing()
      .returning({ id: sessionAttendance.id });
    if (!mark) throw new UserFacingError(`${row.name} is already marked present.`);
    const pts = resolveFeatures(row.features).attendancePoints;
    if (pts > 0) {
      await tx
        .insert(pointsLedger)
        .values({ eventId, userId: row.userId, delta: pts, reason: `Attended: ${row.title}`.slice(0, 200), source: "attendance", sourceId: mark.id, createdBy: actorId })
        .onConflictDoNothing();
    }
    await audit(tx, { actorId, action: "hub.attendance.mark", entity: "event", entityId: eventId, after: { sessionId, userId: row.userId } });
    return row.name;
  });
}

/** Undoes one attendance mark and the points it gave. */
export async function unmarkAttendance(db: Db, actorId: string, eventId: string, attendanceId: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: sessionAttendance.id, sessionId: sessionAttendance.sessionId, registrationId: sessionAttendance.registrationId })
      .from(sessionAttendance)
      .innerJoin(eventSessions, eq(eventSessions.id, sessionAttendance.sessionId))
      .where(and(eq(sessionAttendance.id, attendanceId), eq(eventSessions.eventId, eventId)))
      .limit(1);
    if (!row) throw new UserFacingError("That mark was already removed.");
    await tx.delete(pointsLedger).where(and(eq(pointsLedger.eventId, eventId), eq(pointsLedger.source, "attendance"), eq(pointsLedger.sourceId, row.id)));
    await tx.delete(sessionAttendance).where(eq(sessionAttendance.id, row.id));
    await audit(tx, { actorId, action: "hub.attendance.unmark", entity: "event", entityId: eventId, before: { sessionId: row.sessionId, registrationId: row.registrationId } });
  });
}
