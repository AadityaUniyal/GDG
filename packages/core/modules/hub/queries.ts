import "server-only";
import { asc, eq } from "drizzle-orm";
import { eventDays } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";

/** Every banner for an event (before, each day, after), in date order. Small: about ten rows. */
export async function listEventDays(db: DbOrTx, eventId: string) {
  return db
    .select({
      id: eventDays.id,
      slot: eventDays.slot,
      day: eventDays.day,
      stage: eventDays.stage,
      headline: eventDays.headline,
      bodyMd: eventDays.bodyMd,
      mood: eventDays.mood,
      colour: eventDays.colour,
      ctaLabel: eventDays.ctaLabel,
      ctaTarget: eventDays.ctaTarget,
    })
    .from(eventDays)
    .where(eq(eventDays.eventId, eventId))
    .orderBy(asc(eventDays.day));
}
export type HubDay = Awaited<ReturnType<typeof listEventDays>>[number];
