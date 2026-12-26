import { safeEqual } from "@gdg/core/lib/safe-equal";
import { db } from "@gdg/core/lib/db";
import { mailerFromEnv } from "@gdg/core/lib/mail";
import { drainOutbox, enqueueDueReminders, pruneOutbox, type DrainResult } from "@gdg/core/modules/notifications";

/**
 * Called every 15 minutes by an AWS EventBridge rule (infra/aws/outbox-schedule) with
 * `Authorization: Bearer $JOBS_SECRET`. Safe to call often and in parallel.
 * Each run also queues day-before reminders (idempotent per registration), then sends batch after batch until the
 * queue is empty or the time budget is used (a cancelled 500-person event used to take hours at one batch per run),
 * and finally prunes old sent rows.
 */
export const maxDuration = 60;
const BATCH = 50;
const BUDGET_MS = 40_000;
export async function POST(request: Request) {
  const secret = process.env.JOBS_SECRET ?? "";
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const ok = secret.length >= 32 && safeEqual(given, secret);
  if (!ok) return new Response("Unauthorized", { status: 401 });

  const started = Date.now();
  const reminders = await enqueueDueReminders(db, new Date());
  const mailer = mailerFromEnv();
  const total: DrainResult = { claimed: 0, sent: 0, skipped: 0, retried: 0, dead: 0 };
  let batches = 0;
  for (;;) {
    const r = await drainOutbox(db, mailer, { batch: BATCH });
    batches++;
    for (const k of Object.keys(total) as (keyof DrainResult)[]) total[k] += r[k];
    // A short batch means the queue is empty (or the rest isn't due yet).
    if (r.claimed < BATCH || Date.now() - started > BUDGET_MS) break;
  }
  const pruned = await pruneOutbox(db);
  return Response.json({ ...total, batches, remindersQueued: reminders, pruned }, { headers: { "Cache-Control": "no-store" } });
}
