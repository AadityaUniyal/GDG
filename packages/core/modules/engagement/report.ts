/** Numbers for the organiser report after an event. Counted from registrations and feedback; nothing is typed by hand. */
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { registrations } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import { feedbackSummary } from "./feedback";

export async function eventReport(db: DbOrTx, eventId: string) {
  const [counts] = await db
    .select({
      registered: sql<number>`count(*)::int`,
      confirmed: sql<number>`count(*) filter (where ${registrations.status} = 'confirmed')::int`,
      waitlisted: sql<number>`count(*) filter (where ${registrations.status} = 'waitlisted')::int`,
      cancelled: sql<number>`count(*) filter (where ${registrations.status} = 'cancelled')::int`,
      checkedIn: sql<number>`count(*) filter (where ${registrations.checkedInAt} is not null)::int`,
      // Checked in here, and never checked in at any event that started earlier.
      firstTimers: sql<number>`count(*) filter (where ${registrations.checkedInAt} is not null and not exists (
        select 1 from "registrations" r2 join "events" e2 on e2."id" = r2."event_id"
        where r2."user_id" = "registrations"."user_id" and r2."checked_in_at" is not null
          and e2."starts_at" < (select e."starts_at" from "events" e where e."id" = "registrations"."event_id")))::int`,
    })
    .from(registrations)
    .where(eq(registrations.eventId, eventId));

  const sources = await db
    .select({ source: sql<string>`coalesce(nullif(${registrations.source}, ''), 'direct')`, n: sql<number>`count(*)::int` })
    .from(registrations)
    .where(and(eq(registrations.eventId, eventId), isNotNull(registrations.id)))
    .groupBy(sql`1`)
    .orderBy(sql`2 desc`)
    .limit(8);

  const feedback = await feedbackSummary(db, eventId);
  const showUpRate = counts.confirmed > 0 ? Math.round((100 * counts.checkedIn) / counts.confirmed) : null;
  return { ...counts, showUpRate, sources, feedback };
}
export type EventReport = Awaited<ReturnType<typeof eventReport>>;
