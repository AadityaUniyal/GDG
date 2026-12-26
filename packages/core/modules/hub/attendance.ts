import "server-only";
import { and, eq } from "drizzle-orm";
import { events, eventSessions, pointsLedger, registrations, resolveFeatures, sessionAttendance } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import { canMarkAttendance } from "./schedule";

export class AttendanceError extends Error {}

/**
 * "I'm here" for an online session. Only the person's own confirmed registration for that session's event counts,
 * only inside the session window, and only once (a repeat tap is a no-op).
 */
export async function markAttendance(db: DbOrTx, userId: string, sessionId: string, now: Date): Promise<"marked" | "already"> {
  const [row] = await db
    .select({
      startsAt: eventSessions.startsAt,
      endsAt: eventSessions.endsAt,
      liveOverride: eventSessions.liveOverride,
      title: eventSessions.title,
      eventId: eventSessions.eventId,
      features: events.features,
      registrationId: registrations.id,
    })
    .from(eventSessions)
    .innerJoin(events, eq(events.id, eventSessions.eventId))
    .innerJoin(
      registrations,
      and(eq(registrations.eventId, eventSessions.eventId), eq(registrations.userId, userId), eq(registrations.status, "confirmed")),
    )
    .where(eq(eventSessions.id, sessionId))
    .limit(1);
  if (!row) throw new AttendanceError("Only confirmed participants can mark attendance.");
  if (!canMarkAttendance(row, now)) throw new AttendanceError("Attendance opens when the session starts and closes 30 minutes after it ends.");
  // The mark and its points are written together.
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(sessionAttendance)
      .values({ sessionId, registrationId: row.registrationId, by: "self", markedAt: now })
      .onConflictDoNothing()
      .returning({ id: sessionAttendance.id });
    if (!inserted.length) return "already" as const;
    // Points for showing up, when the event gives them (one ledger row per attendance, so it can't count twice).
    const pts = resolveFeatures(row.features).attendancePoints;
    if (pts > 0) {
      await tx
        .insert(pointsLedger)
        .values({ eventId: row.eventId, userId, delta: pts, reason: `Attended: ${row.title}`.slice(0, 200), source: "attendance", sourceId: inserted[0].id })
        .onConflictDoNothing();
    }
    return "marked" as const;
  });
}

/** The sessions one registration has marked "I'm here" on. */
export async function attendedSessionIds(db: DbOrTx, registrationId: string | null): Promise<Set<string>> {
  if (!registrationId) return new Set();
  const rows = await db.select({ id: sessionAttendance.sessionId }).from(sessionAttendance).where(eq(sessionAttendance.registrationId, registrationId));
  return new Set(rows.map((r) => r.id));
}
