import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { certificates, events, registrations } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import { attendedEvent } from "@gdg/core/modules/registrations/attended";
import type { CertificateKind, History } from "./rules";

/** Everything the badge/streak rules need for one member, in two queries. */
export async function getHistory(db: DbOrTx, userId: string, now: Date): Promise<History> {
  const [attended, certRows, [confirmedRow]] = await Promise.all([
    db
      .select({ kind: events.kind, startsAt: events.startsAt, endsAt: events.endsAt, registeredAt: registrations.createdAt })
      .from(registrations)
      .innerJoin(events, eq(events.id, registrations.eventId))
      .where(and(eq(registrations.userId, userId), attendedEvent)),
    db
      .select({ kind: certificates.kind })
      .from(certificates)
      .innerJoin(registrations, eq(registrations.id, certificates.registrationId))
      .where(and(eq(registrations.userId, userId), isNull(certificates.revokedAt))),
    // Only past events count toward the show-up rate: an upcoming ticket isn't a no-show yet.
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(registrations)
      .innerJoin(events, eq(events.id, registrations.eventId))
      .where(and(eq(registrations.userId, userId), eq(registrations.status, "confirmed"), lt(events.endsAt, now))),
  ]);
  return {
    attended,
    certificates: certRows.map((c) => c.kind as CertificateKind),
    confirmed: confirmedRow?.n ?? 0,
  };
}
