/** Study-jam tracker: attendees tick off each week (agenda session) as they finish it. Self-reported, private to them. */
import { and, asc, eq } from "drizzle-orm";
import { eventSessions, events, registrations, sessionProgress } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import { ResourceError } from "./resources";

async function ownConfirmedRegistration(db: DbOrTx, registrationId: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(registrationId)) return null;
  const [reg] = await db
    .select({ id: registrations.id, eventId: registrations.eventId, kind: events.kind })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(and(eq(registrations.id, registrationId), eq(registrations.userId, userId), eq(registrations.status, "confirmed")))
    .limit(1);
  return reg ?? null;
}

/** Null unless this is the viewer's confirmed study-jam ticket with an agenda. */
export async function studyJamChecklist(db: DbOrTx, registrationId: string, userId: string, now: Date) {
  const reg = await ownConfirmedRegistration(db, registrationId, userId);
  if (!reg || reg.kind !== "study_jam") return null;
  const rows = await db
    .select({ id: eventSessions.id, title: eventSessions.title, startsAt: eventSessions.startsAt, completedAt: sessionProgress.completedAt })
    .from(eventSessions)
    .leftJoin(sessionProgress, and(eq(sessionProgress.sessionId, eventSessions.id), eq(sessionProgress.registrationId, registrationId)))
    .where(eq(eventSessions.eventId, reg.eventId))
    .orderBy(asc(eventSessions.startsAt));
  if (rows.length === 0) return null;
  return rows.map((r) => ({ id: r.id, title: r.title, startsAt: r.startsAt, done: Boolean(r.completedAt), unlocked: r.startsAt <= now }));
}

export async function setSessionDone(db: DbOrTx, userId: string, registrationId: string, sessionId: string, done: boolean, now: Date) {
  const reg = await ownConfirmedRegistration(db, registrationId, userId);
  if (!reg || reg.kind !== "study_jam") throw new ResourceError("This ticket doesn't have a study-jam tracker");
  const [session] = await db
    .select({ startsAt: eventSessions.startsAt })
    .from(eventSessions)
    .where(and(eq(eventSessions.id, sessionId), eq(eventSessions.eventId, reg.eventId)))
    .limit(1);
  if (!session) throw new ResourceError("That week isn't part of this study jam");
  if (session.startsAt > now) throw new ResourceError("You can tick this week off once it has started");
  if (done) {
    await db.insert(sessionProgress).values({ registrationId, sessionId }).onConflictDoNothing();
  } else {
    await db.delete(sessionProgress).where(and(eq(sessionProgress.registrationId, registrationId), eq(sessionProgress.sessionId, sessionId)));
  }
}
