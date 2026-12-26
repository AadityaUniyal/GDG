/**
 * Door check-in (DESIGN.md §9.3). One conditional UPDATE marks the ticket, so two volunteers
 * scanning the same QR at the same moment can't both "succeed": the second sees "already".
 */
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { certificates, registrations, users } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db } from "@gdg/core/lib/db/types";

export type CheckInOutcome = "checked_in" | "already_checked_in" | "not_confirmed" | "wrong_event" | "not_found";

export type CheckInResult = {
  outcome: CheckInOutcome;
  registrationId?: string;
  name?: string;
  checkedInAt?: Date | null;
  status?: string;
};

/** Accepts the raw QR payload or a typed code; tolerant of spaces, case and the GDG: prefix. */
export function normaliseTicketCode(raw: string): string {
  return raw.trim().replace(/^gdg:/i, "").replace(/\s+/g, "").toUpperCase();
}

export async function checkIn(
  db: Db,
  input: { eventId: string; ticketCode: string; staffId: string },
  now: Date = new Date(),
): Promise<CheckInResult> {
  const code = normaliseTicketCode(input.ticketCode);
  if (!/^[0-9A-Z]{20,40}$/.test(code)) return { outcome: "not_found" };

  return db.transaction(async (tx) => {
    const [done] = await tx
      .update(registrations)
      .set({ checkedInAt: now, checkedInBy: input.staffId })
      .where(
        and(
          eq(registrations.ticketCode, code),
          eq(registrations.eventId, input.eventId),
          eq(registrations.status, "confirmed"),
          isNull(registrations.checkedInAt),
        ),
      )
      .returning({ id: registrations.id, userId: registrations.userId });

    if (done) {
      const [u] = await tx.select({ name: users.name }).from(users).where(eq(users.id, done.userId)).limit(1);
      await audit(tx, { actorId: input.staffId, action: "registration.checkin", entity: "registration", entityId: done.id });
      return { outcome: "checked_in", registrationId: done.id, name: u?.name, checkedInAt: now };
    }

    // Explain why it failed, so the volunteer knows what to tell the person at the door.
    const [reg] = await tx
      .select({
        id: registrations.id,
        eventId: registrations.eventId,
        status: registrations.status,
        checkedInAt: registrations.checkedInAt,
        name: users.name,
      })
      .from(registrations)
      .innerJoin(users, eq(users.id, registrations.userId))
      .where(eq(registrations.ticketCode, code))
      .limit(1);

    if (!reg) return { outcome: "not_found" };
    if (reg.eventId !== input.eventId) return { outcome: "wrong_event", name: reg.name };
    if (reg.status !== "confirmed") return { outcome: "not_confirmed", name: reg.name, status: reg.status, registrationId: reg.id };
    return { outcome: "already_checked_in", name: reg.name, checkedInAt: reg.checkedInAt, registrationId: reg.id };
  });
}

/** Manual check-in by registration id (from the search box when someone lost their phone). */
export async function checkInById(db: Db, input: { eventId: string; registrationId: string; staffId: string }, now = new Date()) {
  const [reg] = await db
    .select({ ticketCode: registrations.ticketCode })
    .from(registrations)
    .where(and(eq(registrations.id, input.registrationId), eq(registrations.eventId, input.eventId)))
    .limit(1);
  if (!reg) return { outcome: "not_found" } satisfies CheckInResult;
  return checkIn(db, { eventId: input.eventId, ticketCode: reg.ticketCode, staffId: input.staffId }, now);
}

export type UndoCheckInOutcome = "undone" | "not_found" | "not_checked_in" | "has_certificate";

/** `eventId`, when given, must match (the scanner passes the event it is scanning for). Safe to send twice. */
export async function undoCheckIn(db: Db, input: { registrationId: string; staffId: string; eventId?: string }): Promise<UndoCheckInOutcome> {
  return db.transaction(async (tx) => {
    // A valid certificate says the person was there. Undoing the check-in behind it would leave a
    // certificate for someone who, on record, never came: revoke the certificate first.
    const [cert] = await tx
      .select({ id: certificates.id })
      .from(certificates)
      .where(and(eq(certificates.registrationId, input.registrationId), isNull(certificates.revokedAt)))
      .limit(1);
    if (cert) return "has_certificate";

    const scope = and(eq(registrations.id, input.registrationId), input.eventId ? eq(registrations.eventId, input.eventId) : undefined);
    const [row] = await tx
      .update(registrations)
      .set({ checkedInAt: null, checkedInBy: null })
      .where(and(scope, isNotNull(registrations.checkedInAt)))
      .returning({ id: registrations.id });
    if (!row) {
      // Nothing to undo: tell a repeated tap (already undone) apart from a wrong id, and write no audit row.
      const [exists] = await tx.select({ id: registrations.id }).from(registrations).where(scope).limit(1);
      return exists ? "not_checked_in" : "not_found";
    }
    await audit(tx, { actorId: input.staffId, action: "registration.checkin_undo", entity: "registration", entityId: row.id });
    return "undone";
  });
}
