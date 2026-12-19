/**
 * Day-before reminders. Each outbox run calls this; it queues one reminder per confirmed registration
 * whose event starts in the window. The dedupe key makes repeat runs (and overlapping windows) harmless.
 * The worker re-checks state before sending, so a cancellation after queueing still stops the email.
 */
import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { events, outbox, registrations } from "@gdg/core/db/schema";
import type { Db } from "@gdg/core/lib/db/types";

const HOUR = 3_600_000;

export async function enqueueDueReminders(db: Db, now: Date, opts: { fromHours?: number; toHours?: number; limit?: number } = {}) {
  const from = new Date(now.getTime() + (opts.fromHours ?? 20) * HOUR);
  const to = new Date(now.getTime() + (opts.toHours ?? 26) * HOUR);
  const due = await db
    .select({ id: registrations.id })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(
      and(
        eq(registrations.status, "confirmed"),
        inArray(events.status, ["published", "registration_open", "registration_closed"]),
        gt(events.startsAt, from),
        lte(events.startsAt, to),
        // Skip ones already queued. Without this, a big event (500+ confirmed) re-selected the same
        // first 500 every run, the dedupe key dropped them all, and everyone else never got a reminder.
        sql`not exists (select 1 from ${outbox} o where o."dedupe_key" = 'reg:' || ${registrations.id} || ':reminder')`,
      ),
    )
    .limit(opts.limit ?? 500);
  if (due.length === 0) return 0;
  // One insert for the batch; the dedupe key still makes overlapping runs harmless.
  await db
    .insert(outbox)
    .values(due.map((r) => ({ topic: "registration.reminder", payload: { registrationId: r.id }, dedupeKey: `reg:${r.id}:reminder` })))
    .onConflictDoNothing({ target: outbox.dedupeKey });
  return due.length;
}
