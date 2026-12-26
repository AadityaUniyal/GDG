/** Agenda editing: sessions on an event and who speaks at them. The public event page already renders these. */
import { and, asc, eq, inArray, notExists, sql } from "drizzle-orm";
import { z } from "zod";
import { eventSessions, events, pointsLedger, sessionAttendance, sessionSpeakers, speakers } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";
import { clearBannerButtons } from "@gdg/core/modules/events/banner-cta";
import { ResourceError } from "./resources";

export const MAX_SESSIONS = 40;
export const MAX_SPEAKERS_PER_SESSION = 4;

/** "Name | Title | Org", one per line. Title and org are optional. */
const speakerLines = z
  .string()
  .max(800)
  .default("")
  .transform((s) =>
    s
      .split(/\r?\n/)
      .map((line) => line.split("|").map((p) => p.trim()))
      .filter(([name]) => name)
      .map(([name, title, org]) => ({ name: name.slice(0, 80), title: title?.slice(0, 80) || null, org: org?.slice(0, 80) || null })),
  )
  .refine((list) => list.length <= MAX_SPEAKERS_PER_SESSION, `At most ${MAX_SPEAKERS_PER_SESSION} speakers per session`);

export const sessionInputSchema = z
  .object({
    title: z.string().trim().min(2, "Give the session a title").max(120),
    description: z.string().trim().max(500).default(""),
    room: z.string().trim().max(60).default(""),
    startsAt: z.date({ message: "Start time is required" }),
    endsAt: z.date({ message: "End time is required" }),
    speakers: speakerLines,
  })
  .refine((s) => s.endsAt > s.startsAt, { path: ["endsAt"], message: "End must be after start" });
export type SessionInput = z.output<typeof sessionInputSchema>;

export async function listAgenda(db: DbOrTx, eventId: string) {
  const rows = await db
    .select({ id: eventSessions.id, title: eventSessions.title, room: eventSessions.room, startsAt: eventSessions.startsAt, endsAt: eventSessions.endsAt })
    .from(eventSessions)
    .where(eq(eventSessions.eventId, eventId))
    .orderBy(asc(eventSessions.startsAt));
  const ids = rows.map((r) => r.id);
  const sp = ids.length
    ? await db
        .select({ sessionId: sessionSpeakers.sessionId, name: speakers.name, org: speakers.org })
        .from(sessionSpeakers)
        .innerJoin(speakers, eq(speakers.id, sessionSpeakers.speakerId))
        .where(inArray(sessionSpeakers.sessionId, ids))
    : [];
  return rows.map((r) => ({ ...r, speakers: sp.filter((s) => s.sessionId === r.id).map(({ name, org }) => ({ name, org })) }));
}

export async function addSession(db: Db, actorId: string, eventId: string, input: SessionInput) {
  return db.transaction(async (tx) => {
    const [event] = await tx
      .select({ id: events.id, slug: events.slug, startsAt: events.startsAt, endsAt: events.endsAt })
      .from(events)
      .where(eq(events.id, eventId))
      .for("update")
      .limit(1);
    if (!event) throw new ResourceError("Event not found");
    if (input.startsAt < event.startsAt || input.endsAt > event.endsAt) {
      throw new ResourceError("The session has to fit inside the event's start and end times");
    }
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(eventSessions).where(eq(eventSessions.eventId, eventId));
    if (n >= MAX_SESSIONS) throw new ResourceError(`An event can have at most ${MAX_SESSIONS} sessions`);

    const [session] = await tx
      .insert(eventSessions)
      .values({
        eventId,
        title: input.title,
        description: input.description || null,
        room: input.room || null,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
      })
      .returning({ id: eventSessions.id });

    for (const s of input.speakers) {
      // Reuse a speaker row when name and org match exactly, so one person isn't listed twice.
      const [existing] = await tx
        .select({ id: speakers.id })
        .from(speakers)
        .where(and(sql`lower(${speakers.name}) = lower(${s.name})`, s.org ? sql`lower(${speakers.org}) = lower(${s.org})` : sql`${speakers.org} is null`))
        .limit(1);
      const speakerId = existing?.id ?? (await tx.insert(speakers).values(s).returning({ id: speakers.id }))[0].id;
      await tx.insert(sessionSpeakers).values({ sessionId: session.id, speakerId }).onConflictDoNothing();
    }

    await audit(tx, {
      actorId,
      action: "event.session.add",
      entity: "event",
      entityId: eventId,
      after: { title: input.title, speakers: input.speakers.map((s) => s.name) },
    });
    return { id: session.id, slug: event.slug };
  });
}

export async function removeSession(db: Db, actorId: string, eventId: string, sessionId: string) {
  return db.transaction(async (tx) => {
    // Attendance rows go with the session (cascade); their points have no FK, so they are removed here, as in the hub.
    const marks = tx.select({ id: sessionAttendance.id }).from(sessionAttendance).where(eq(sessionAttendance.sessionId, sessionId));
    await tx.delete(pointsLedger).where(and(eq(pointsLedger.eventId, eventId), eq(pointsLedger.source, "attendance"), inArray(pointsLedger.sourceId, marks)));
    const [row] = await tx
      .delete(eventSessions)
      .where(and(eq(eventSessions.id, sessionId), eq(eventSessions.eventId, eventId)))
      .returning({ title: eventSessions.title });
    if (!row) throw new ResourceError("That session was already removed");
    // Drop speaker rows nobody uses any more (and that aren't tied to a member account).
    await tx
      .delete(speakers)
      .where(
        and(
          sql`${speakers.userId} is null`,
          notExists(tx.select({ x: sql`1` }).from(sessionSpeakers).where(eq(sessionSpeakers.speakerId, speakers.id))),
        ),
      );
    await clearBannerButtons(tx, eventId, `session:${sessionId}`);
    const [event] = await tx.select({ slug: events.slug }).from(events).where(eq(events.id, eventId)).limit(1);
    await audit(tx, { actorId, action: "event.session.remove", entity: "event", entityId: eventId, before: row });
    return { slug: event?.slug ?? "" };
  });
}
