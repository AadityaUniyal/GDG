import "server-only";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { events, eventSessions, pointsLedger, registrations, resolveFeatures, sessionAttendance, users } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import { sessionState } from "./schedule";

/**
 * "Verify your GDG Pass" before an online session (/e/slug/join). The check runs on the server: the signed-in person
 * must hold a confirmed registration (their pass) for the session's event, and the call must be open. A verified join
 * counts as attendance for that session, so certificates and points rest on it.
 *
 * Honest limit: once someone is in the call they have the meeting link. The organisers keep "host lets people in" on in
 * Meet and admit the names on the verified list (listVerifiedForSession).
 */

export class PassCheckError extends Error {}

/** The tail of a pass code that people and hosts compare out loud: the last 6 characters, grouped "XXX-XXX". */
export function passTail(ticketCode: string) {
  const t = ticketCode.slice(-6).toUpperCase();
  return `${t.slice(0, 3)}-${t.slice(3)}`;
}

async function loadCheck(db: DbOrTx, userId: string, sessionId: string) {
  const [row] = await db
    .select({
      sessionId: eventSessions.id,
      title: eventSessions.title,
      startsAt: eventSessions.startsAt,
      endsAt: eventSessions.endsAt,
      liveOverride: eventSessions.liveOverride,
      meetUrl: eventSessions.meetUrl,
      eventId: events.id,
      eventMeetingUrl: events.meetingUrl,
      features: events.features,
      registrationId: registrations.id,
      status: registrations.status,
      ticketCode: registrations.ticketCode,
      name: users.name,
      image: users.image,
    })
    .from(eventSessions)
    .innerJoin(events, eq(events.id, eventSessions.eventId))
    .innerJoin(users, eq(users.id, userId))
    .leftJoin(registrations, and(eq(registrations.eventId, eventSessions.eventId), eq(registrations.userId, userId)))
    .where(eq(eventSessions.id, sessionId))
    .limit(1);
  return row ?? null;
}

export type PassCheck = {
  sessionId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  name: string;
  image: string | null;
  /** The person's pass for this event, when it's confirmed. */
  pass: { registrationId: string; ticketCode: string; tail: string } | null;
  /** Why they can't go in now, or null when the call is open to them. */
  blocked: null | "no_pass" | "not_open" | "ended" | "no_link";
  verifiedAt: Date | null;
};

/** What the verify screen shows. Nothing here is secret to the person: it's their own pass. */
export async function getPassCheck(db: DbOrTx, userId: string, sessionId: string, now: Date): Promise<PassCheck | null> {
  const row = await loadCheck(db, userId, sessionId);
  if (!row) return null;
  const confirmed = row.status === "confirmed" && row.registrationId && row.ticketCode;
  const state = sessionState(row, now);
  let verifiedAt: Date | null = null;
  if (confirmed) {
    const [a] = await db
      .select({ verifiedAt: sessionAttendance.verifiedAt })
      .from(sessionAttendance)
      .where(and(eq(sessionAttendance.sessionId, sessionId), eq(sessionAttendance.registrationId, row.registrationId!)))
      .limit(1);
    verifiedAt = a?.verifiedAt ?? null;
  }
  return {
    sessionId: row.sessionId,
    title: row.title,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    name: row.name,
    image: row.image,
    pass: confirmed ? { registrationId: row.registrationId!, ticketCode: row.ticketCode!, tail: passTail(row.ticketCode!) } : null,
    blocked: !confirmed ? "no_pass" : state === "upcoming" ? "not_open" : state === "ended" ? "ended" : !(row.meetUrl ?? row.eventMeetingUrl) ? "no_link" : null,
    verifiedAt,
  };
}

/**
 * Verifies the pass and records the join, then returns the meeting link to send the person to. Re-checks everything:
 * the screen they pressed the button on may be stale. A repeat (rejoining after a dropped call) keeps the first time.
 */
export async function verifyPassAndJoin(db: DbOrTx, userId: string, sessionId: string, now: Date): Promise<string> {
  const row = await loadCheck(db, userId, sessionId);
  if (!row) throw new PassCheckError("That session doesn't exist.");
  if (row.status !== "confirmed" || !row.registrationId) throw new PassCheckError("Your GDG Pass for this event isn't confirmed, so the call isn't open to you.");
  const state = sessionState(row, now);
  if (state === "upcoming") throw new PassCheckError("The call opens 15 minutes before the session starts.");
  if (state === "ended") throw new PassCheckError("This session has ended.");
  const link = row.meetUrl ?? row.eventMeetingUrl;
  if (!link) throw new PassCheckError("The organisers haven't added the meeting link yet.");

  // The attendance and its points are written together: never a mark without its points, or points without a mark.
  const registrationId = row.registrationId;
  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(sessionAttendance)
      .values({ sessionId, registrationId, by: "self", markedAt: now, verifiedAt: now })
      .onConflictDoUpdate({
        target: [sessionAttendance.sessionId, sessionAttendance.registrationId],
        set: { verifiedAt: sql`coalesce(${sessionAttendance.verifiedAt}, ${now.toISOString()}::timestamptz)` },
      })
      .returning({ id: sessionAttendance.id });
    // Points for showing up, once per attendance (the ledger's unique source id makes a repeat a no-op).
    const pts = resolveFeatures(row.features).attendancePoints;
    if (pts > 0 && inserted[0]) {
      await tx
        .insert(pointsLedger)
        .values({ eventId: row.eventId, userId, delta: pts, reason: `Attended: ${row.title}`.slice(0, 200), source: "attendance", sourceId: inserted[0].id })
        .onConflictDoNothing();
    }
  });
  return link;
}

/** The host's list: who verified their pass for this session, first verified first. */
export async function listVerifiedForSession(db: DbOrTx, sessionId: string) {
  const rows = await db
    .select({ name: users.name, email: users.email, ticketCode: registrations.ticketCode, verifiedAt: sessionAttendance.verifiedAt })
    .from(sessionAttendance)
    .innerJoin(registrations, eq(registrations.id, sessionAttendance.registrationId))
    .innerJoin(users, eq(users.id, registrations.userId))
    .where(and(eq(sessionAttendance.sessionId, sessionId), isNotNull(sessionAttendance.verifiedAt)))
    .orderBy(asc(sessionAttendance.verifiedAt));
  return rows.map((r) => ({ name: r.name, email: r.email, tail: passTail(r.ticketCode), verifiedAt: r.verifiedAt! }));
}
