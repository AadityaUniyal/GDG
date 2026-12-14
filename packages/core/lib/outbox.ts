import { outbox } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";

/** Topics the job drain knows how to handle. Add a handler before adding a topic. */
export type OutboxTopic =
  | "registration.confirmed"
  | "registration.waitlisted"
  | "registration.promoted"
  | "registration.cancelled"
  | "registration.reminder"
  | "event.cancelled";

/**
 * Records a side effect (email, PDF, ...) as data in the caller's transaction, so it is
 * sent only if the transaction commits and never lost if the process crashes afterwards
 * (DESIGN.md §9.5). `dedupeKey` makes enqueueing idempotent.
 */
export async function enqueue(
  tx: DbOrTx,
  topic: OutboxTopic,
  payload: Record<string, unknown>,
  dedupeKey?: string,
) {
  await tx
    .insert(outbox)
    .values({ topic, payload, dedupeKey })
    .onConflictDoNothing({ target: outbox.dedupeKey });
}
