/**
 * Post-event feedback. Only people who attended (checked in at the door, or joined a session online) can answer, once,
 * within FEEDBACK_WINDOW_DAYS of the event ending, so the numbers describe people who were there. Comments are staff-only.
 */
import { and, desc, eq, gte, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { eventFeedback, events, registrations } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import { attendedEvent } from "@gdg/core/modules/registrations/attended";

export const FEEDBACK_WINDOW_DAYS = 30;
const windowStart = (now: Date) => new Date(now.getTime() - FEEDBACK_WINDOW_DAYS * 86_400_000);

export const feedbackInputSchema = z.object({
  rating: z.coerce.number().int().min(1, "Pick a rating").max(5),
  wouldReturn: z.enum(["yes", "no"], { message: "Tell us if you'd come again" }).transform((v) => v === "yes"),
  comment: z
    .string()
    .trim()
    .max(1000, "Keep it under 1,000 characters")
    .transform((v) => (v === "" ? null : v)),
});
export type FeedbackInput = z.output<typeof feedbackInputSchema>;

export class FeedbackError extends Error {}

/** Attended events, ended within the window, that this member hasn't rated yet. Newest first. */
export async function pendingFeedback(db: DbOrTx, userId: string, now: Date) {
  return db
    .select({ registrationId: registrations.id, title: events.title, slug: events.slug, endsAt: events.endsAt })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .leftJoin(eventFeedback, eq(eventFeedback.registrationId, registrations.id))
    .where(
      and(
        eq(registrations.userId, userId),
        attendedEvent,
        lt(events.endsAt, now),
        gte(events.endsAt, windowStart(now)),
        isNull(eventFeedback.registrationId),
      ),
    )
    .orderBy(desc(events.endsAt))
    .limit(5);
}

/** What the ticket page needs: can this member answer now, or did they already? */
export async function feedbackStatus(db: DbOrTx, registrationId: string, userId: string, now: Date) {
  const [row] = await db
    .select({
      attended: sql<boolean>`${attendedEvent}`,
      endsAt: events.endsAt,
      answered: sql<boolean>`${eventFeedback.registrationId} is not null`,
    })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .leftJoin(eventFeedback, eq(eventFeedback.registrationId, registrations.id))
    .where(and(eq(registrations.id, registrationId), eq(registrations.userId, userId)))
    .limit(1);
  if (!row || !row.attended || row.endsAt >= now) return "not_yet" as const;
  if (row.answered) return "answered" as const;
  return row.endsAt < windowStart(now) ? ("closed" as const) : ("open" as const);
}

export async function submitFeedback(db: DbOrTx, userId: string, registrationId: string, input: FeedbackInput, now: Date) {
  const [reg] = await db
    .select({ eventId: registrations.eventId, attended: sql<boolean>`${attendedEvent}`, endsAt: events.endsAt })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(and(eq(registrations.id, registrationId), eq(registrations.userId, userId)))
    .limit(1);
  if (!reg) throw new FeedbackError("We couldn't find that ticket");
  if (!reg.attended) throw new FeedbackError("Feedback is for people who attended the event");
  if (reg.endsAt >= now) throw new FeedbackError("You can leave feedback once the event has ended");
  if (reg.endsAt < windowStart(now)) throw new FeedbackError("Feedback for this event has closed");
  const inserted = await db
    .insert(eventFeedback)
    .values({ registrationId, eventId: reg.eventId, ...input })
    .onConflictDoNothing()
    .returning({ id: eventFeedback.registrationId });
  return { created: inserted.length > 0 };
}

/** Staff report: how many answered, the average, the spread, and the latest comments. */
export async function feedbackSummary(db: DbOrTx, eventId: string) {
  const [agg] = await db
    .select({
      responses: sql<number>`count(*)::int`,
      average: sql<number | null>`round(avg(${eventFeedback.rating})::numeric, 1)::float`,
      wouldReturn: sql<number>`count(*) filter (where ${eventFeedback.wouldReturn})::int`,
      r1: sql<number>`count(*) filter (where ${eventFeedback.rating} = 1)::int`,
      r2: sql<number>`count(*) filter (where ${eventFeedback.rating} = 2)::int`,
      r3: sql<number>`count(*) filter (where ${eventFeedback.rating} = 3)::int`,
      r4: sql<number>`count(*) filter (where ${eventFeedback.rating} = 4)::int`,
      r5: sql<number>`count(*) filter (where ${eventFeedback.rating} = 5)::int`,
    })
    .from(eventFeedback)
    .where(eq(eventFeedback.eventId, eventId));
  const comments = await db
    .select({ rating: eventFeedback.rating, comment: eventFeedback.comment, createdAt: eventFeedback.createdAt })
    .from(eventFeedback)
    .where(and(eq(eventFeedback.eventId, eventId), isNotNull(eventFeedback.comment)))
    .orderBy(desc(eventFeedback.createdAt))
    .limit(50);
  return {
    responses: agg.responses,
    average: agg.average,
    wouldReturn: agg.wouldReturn,
    distribution: [agg.r1, agg.r2, agg.r3, agg.r4, agg.r5],
    comments: comments as { rating: number; comment: string; createdAt: Date }[],
  };
}
