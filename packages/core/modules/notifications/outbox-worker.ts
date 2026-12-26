/**
 * Outbox drain (DESIGN.md §9.5). Turns committed `outbox` rows into emails.
 *
 * - Claims a batch with FOR UPDATE SKIP LOCKED, so several workers (cron + after()) never take the same row.
 * - Sends OUTSIDE any transaction. A crashed worker's rows become claimable again when `locked_until` passes.
 * - Retries with exponential backoff; after MAX_ATTEMPTS the row is marked `dead` for a human to look at.
 * - Delivery is at-least-once: a crash between "sent" and "marked done" can send one duplicate.
 *
 * No `server-only` import: also runs from the `npm run jobs:outbox` script.
 */
import { and, asc, eq, inArray, lt, lte, or, sql } from "drizzle-orm";
import { events, outbox, registrations, resolveFeatures, users } from "@gdg/core/db/schema";
import type { Db } from "@gdg/core/lib/db/types";
import type { Mailer } from "@gdg/core/lib/mail";
import { renderEmail, type EmailKind } from "./templates";

export const MAX_ATTEMPTS = 6;
const LOCK_MS = 2 * 60_000;

const TOPICS: Record<string, { kind: EmailKind; expect?: "confirmed" | "waitlisted" | "cancelled" }> = {
  "registration.confirmed": { kind: "confirmed", expect: "confirmed" },
  "registration.promoted": { kind: "promoted", expect: "confirmed" },
  "registration.waitlisted": { kind: "waitlisted", expect: "waitlisted" },
  "registration.cancelled": { kind: "cancelled", expect: "cancelled" },
  "registration.reminder": { kind: "reminder", expect: "confirmed" },
  "event.cancelled": { kind: "event_cancelled" },
};

export function backoffMs(attempts: number): number {
  return Math.min(60, 2 ** attempts) * 60_000; // 2, 4, 8, 16, 32, 60 minutes
}

export type DrainResult = { claimed: number; sent: number; skipped: number; retried: number; dead: number };

export async function drainOutbox(
  db: Db,
  mailer: Mailer,
  opts: { batch?: number; now?: Date; siteUrl?: string } = {},
): Promise<DrainResult> {
  const now = opts.now ?? new Date();
  const siteUrl = (opts.siteUrl ?? process.env.SITE_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");

  const claimed = await db.transaction(async (tx) => {
    const ready = await tx
      .select({ id: outbox.id })
      .from(outbox)
      .where(
        or(
          and(eq(outbox.status, "pending"), lte(outbox.runAfter, now)),
          and(eq(outbox.status, "processing"), lt(outbox.lockedUntil, now)),
        ),
      )
      .orderBy(asc(outbox.id))
      .limit(opts.batch ?? 25)
      .for("update", { skipLocked: true });
    if (ready.length === 0) return [];
    return tx
      .update(outbox)
      .set({ status: "processing", lockedUntil: new Date(now.getTime() + LOCK_MS), attempts: sql`${outbox.attempts} + 1` })
      .where(inArray(outbox.id, ready.map((r) => r.id)))
      .returning();
  });

  const result: DrainResult = { claimed: claimed.length, sent: 0, skipped: 0, retried: 0, dead: 0 };

  for (const job of claimed) {
    // Sends run one after another, so a slow batch can outlast the claim. Renew this row's lock just
    // before working on it, and only if we still own it: if the lock expired and another worker took
    // the row, skip it rather than send the email a second time.
    const lockedUntil = new Date(Date.now() + LOCK_MS);
    const [mine] = await db
      .update(outbox)
      .set({ lockedUntil })
      .where(and(eq(outbox.id, job.id), eq(outbox.status, "processing"), eq(outbox.lockedUntil, job.lockedUntil!)))
      .returning({ id: outbox.id });
    if (!mine) {
      result.skipped++;
      continue;
    }
    const owned = and(eq(outbox.id, job.id), eq(outbox.status, "processing"), eq(outbox.lockedUntil, lockedUntil));
    const finish = (status: "done" | "dead", lastError: string | null = null) =>
      db.update(outbox).set({ status, lockedUntil: null, lastError }).where(owned);

    const spec = TOPICS[job.topic];
    if (!spec) {
      await finish("dead", `No handler for topic ${job.topic}`);
      result.dead++;
      continue;
    }

    try {
      const registrationId = String(job.payload.registrationId ?? "");
      const [row] = await db
        .select({
          status: registrations.status,
          user: { name: users.name, email: users.email, deletedAt: users.deletedAt },
          event: {
            title: events.title,
            slug: events.slug,
            startsAt: events.startsAt,
            endsAt: events.endsAt,
            timezone: events.timezone,
            venue: events.venue,
            isOnline: events.isOnline,
            meetingUrl: events.meetingUrl,
            prepMd: events.prepMd,
          },
          features: events.features,
          eventStatus: events.status,
        })
        .from(registrations)
        .innerJoin(users, eq(users.id, registrations.userId))
        .innerJoin(events, eq(events.id, registrations.eventId))
        .where(eq(registrations.id, registrationId))
        .limit(1);

      // Stale: e.g. "confirmed" email for someone who cancelled a second later. Don't send it.
      if (!row || row.user.deletedAt || (spec.expect && row.status !== spec.expect)) {
        await finish("done", row ? "skipped: state changed before sending" : "skipped: registration not found");
        result.skipped++;
        continue;
      }

      // A reminder is pointless once the event has started or was cancelled.
      if (spec.kind === "reminder" && (row.eventStatus === "cancelled" || row.event.startsAt <= now)) {
        await finish("done", "skipped: event started or cancelled");
        result.skipped++;
        continue;
      }

      await mailer.send(renderEmail(spec.kind, { siteUrl, user: row.user, event: { ...row.event, hub: resolveFeatures(row.features).hub }, registrationId }));
      await finish("done");
      result.sent++;
    } catch (err) {
      const message = err instanceof Error ? err.message.slice(0, 500) : String(err);
      if (job.attempts >= MAX_ATTEMPTS) {
        await finish("dead", message);
        result.dead++;
      } else {
        await db
          .update(outbox)
          .set({ status: "pending", lockedUntil: null, lastError: message, runAfter: new Date(now.getTime() + backoffMs(job.attempts)) })
          .where(owned);
        result.retried++;
      }
    }
  }
  return result;
}

/** Health numbers for the admin overview / monitoring. */
export async function outboxStats(db: Db) {
  const [row] = await db
    .select({
      pending: sql<number>`count(*) filter (where ${outbox.status} = 'pending')::int`,
      dead: sql<number>`count(*) filter (where ${outbox.status} = 'dead')::int`,
      oldestPendingAt: sql<Date | null>`min(${outbox.createdAt}) filter (where ${outbox.status} = 'pending')`,
    })
    .from(outbox);
  return row;
}

/**
 * Deletes sent rows older than `days` (default 30), at most `limit` per call, so the table and the claim query stay
 * small. Safe for dedupe: every key either carries a one-off part (ticket code, time) or, for reminders, only applies
 * in the day before an event, long gone by then. Dead rows stay for a human to look at.
 */
export async function pruneOutbox(db: Db, now = new Date(), opts: { days?: number; limit?: number } = {}) {
  const before = new Date(now.getTime() - (opts.days ?? 30) * 86_400_000);
  const old = db.select({ id: outbox.id }).from(outbox).where(and(eq(outbox.status, "done"), lt(outbox.createdAt, before))).limit(opts.limit ?? 1000);
  const gone = await db.delete(outbox).where(inArray(outbox.id, old)).returning({ id: outbox.id });
  return gone.length;
}
