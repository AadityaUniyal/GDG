/**
 * Day-before reminders. Each outbox run calls this; it queues one reminder per confirmed registration
 * whose event starts in the window. The dedupe key makes repeat runs (and overlapping windows) harmless.
 * The worker re-checks state before sending, so a cancellation after queueing still stops the email.
 */
import { and, eq, gt, inArray, lte } from "drizzle-orm";
import { events, registrations } from "@gdg/core/db/schema";
import type { Db } from "@gdg/core/lib/db/types";
import { enqueue } from "@gdg/core/lib/outbox";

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
      ),
    )
    .limit(opts.limit ?? 500);
  for (const r of due) await enqueue(db, "registration.reminder", { registrationId: r.id }, `reg:${r.id}:reminder`);
  return due.length;
}
