/**
 * Waitlist promotion. Lives in its own file (no import of modules/events) so both the
 * cancel command and the admin capacity editor can use it without an import cycle.
 */
import { and, asc, eq, sql } from "drizzle-orm";
import { events, registrations } from "@gdg/core/db/schema";
import type { Tx } from "@gdg/core/lib/db/types";
import { enqueue } from "@gdg/core/lib/outbox";

/** Promotes the oldest waitlisted registration. SKIP LOCKED keeps concurrent cancellations safe. */
export async function promoteNext(tx: Tx, eventId: string): Promise<string | null> {
  const [next] = await tx
    .select({ id: registrations.id })
    .from(registrations)
    .where(and(eq(registrations.eventId, eventId), eq(registrations.status, "waitlisted")))
    .orderBy(asc(registrations.createdAt), asc(registrations.id))
    .for("update", { skipLocked: true })
    .limit(1);
  if (!next) return null;
  await tx.update(registrations).set({ status: "confirmed" }).where(eq(registrations.id, next.id));
  return next.id;
}

/**
 * Moves waitlisted people into free seats (e.g. after an admin raises capacity), oldest first.
 * The caller must hold the event row lock (`SELECT ... FOR UPDATE`). Returns promoted ids.
 */
export async function fillSeats(tx: Tx, eventId: string, now: Date = new Date()): Promise<string[]> {
  const [ev] = await tx
    .select({ capacity: events.capacity, confirmedCount: events.confirmedCount, status: events.status, startsAt: events.startsAt })
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1);
  if (!ev) return [];
  // No "a seat opened up" emails for an event that is cancelled, finished or already under way.
  if (ev.status === "cancelled" || ev.status === "completed" || ev.startsAt <= now) return [];
  const free = ev.capacity === null ? 10_000 : ev.capacity - ev.confirmedCount;
  if (free <= 0) return [];

  const next = await tx
    .select({ id: registrations.id })
    .from(registrations)
    .where(and(eq(registrations.eventId, eventId), eq(registrations.status, "waitlisted")))
    .orderBy(asc(registrations.createdAt), asc(registrations.id))
    .for("update", { skipLocked: true })
    .limit(free);
  if (next.length === 0) return [];

  for (const r of next) {
    await tx.update(registrations).set({ status: "confirmed" }).where(eq(registrations.id, r.id));
    await enqueue(tx, "registration.promoted", { registrationId: r.id }, `reg:${r.id}:promoted:fill:${Date.now()}`);
  }
  await tx
    .update(events)
    .set({ confirmedCount: sql`${events.confirmedCount} + ${next.length}` })
    .where(eq(events.id, eventId));
  return next.map((r) => r.id);
}
