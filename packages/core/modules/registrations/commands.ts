/**
 * Registration commands: the hot path during a registration rush (DESIGN.md §9.1, §9.2).
 *
 * Correctness rules, all enforced by the database rather than by "check then write" in JS:
 *  - No overselling: the seat is taken by ONE conditional UPDATE (`confirmed_count < capacity`),
 *    and a CHECK constraint backs it up.
 *  - No duplicates: UNIQUE (event_id, user_id) + ON CONFLICT DO NOTHING.
 *  - No lost side effects: outbox + audit rows commit in the same transaction.
 * Keep external calls (captcha, email, storage) OUT of these transactions.
 */
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { certificates, events, registrations } from "@gdg/core/db/schema";
import type { RegistrationStatus } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import { newTicketCode } from "@gdg/core/lib/codes";
import type { Db } from "@gdg/core/lib/db/types";
import { enqueue } from "@gdg/core/lib/outbox";
import { registrationState } from "@gdg/core/modules/events/policies";
import { buildAnswersSchema } from "./answers";
import { RegistrationError } from "./errors";
import { promoteNext } from "./waitlist";

export type RegisterInput = {
  eventId: string;
  userId: string;
  answers?: Record<string, unknown>;
  source?: string | null;
  /** Ticked "I've filled the interest form" (step 1). Required when the event has an interest form. */
  formDone?: boolean;
};

export type RegisterResult = {
  outcome: "confirmed" | "waitlisted" | "already_registered";
  registrationId: string;
  status: RegistrationStatus;
  ticketCode: string;
};

export async function register(db: Db, input: RegisterInput, now: Date = new Date()): Promise<RegisterResult> {
  // 1. Read the event and validate OUTSIDE the transaction (no locks held while validating).
  const [event] = await db
    .select({
      id: events.id,
      status: events.status,
      endsAt: events.endsAt,
      registrationOpensAt: events.registrationOpensAt,
      registrationClosesAt: events.registrationClosesAt,
      waitlistEnabled: events.waitlistEnabled,
      registrationForm: events.registrationForm,
      interestFormUrl: events.interestFormUrl,
    })
    .from(events)
    .where(eq(events.id, input.eventId))
    .limit(1);

  if (!event) throw new RegistrationError("not_found", "Event not found");
  const state = registrationState(event, now);
  if (state !== "open") throw new RegistrationError("not_open", `Registration is ${state.replaceAll("_", " ")}`);

  const parsed = buildAnswersSchema(event.registrationForm).safeParse(input.answers ?? {});
  if (!parsed.success) {
    throw new RegistrationError("invalid_answers", "Some answers need fixing", parsed.error.issues);
  }
  const answers = parsed.data as Record<string, string | boolean>;
  // Step 1 comes first: an event with an interest form only takes portal registrations from people who filled it.
  if (event.interestFormUrl && !input.formDone) {
    throw new RegistrationError("form_first", "Fill the interest form first (step 1), then tick the box to confirm.");
  }
  const formDoneAt = event.interestFormUrl ? now : null;

  return db.transaction(async (tx) => {
    // 1b. Re-check under the event row lock: an organiser may have cancelled or closed the event since
    // step 1. Without this, a registration could commit after the cancel built its "event cancelled"
    // email list, and that person would get "You're registered" and never hear it was called off.
    // Every registration updates this row in step 3 anyway, so locking it first adds no contention.
    const [locked] = await tx
      .select({ status: events.status, endsAt: events.endsAt, registrationOpensAt: events.registrationOpensAt, registrationClosesAt: events.registrationClosesAt })
      .from(events)
      .where(eq(events.id, event.id))
      .for("update")
      .limit(1);
    const lockedState = locked ? registrationState(locked, now) : "cancelled";
    if (lockedState !== "open") throw new RegistrationError("not_open", `Registration is ${lockedState.replaceAll("_", " ")}`);

    // 2. Claim the (event, user) slot. Starts as 'waitlisted' until a seat is secured.
    const [inserted] = await tx
      .insert(registrations)
      .values({
        eventId: event.id,
        userId: input.userId,
        status: "waitlisted",
        answers,
        ticketCode: newTicketCode(),
        source: input.source ?? null,
        formDoneAt,
      })
      .onConflictDoNothing({ target: [registrations.eventId, registrations.userId] })
      .returning({ id: registrations.id, ticketCode: registrations.ticketCode });

    let regId: string;
    let ticketCode: string;

    if (inserted) {
      regId = inserted.id;
      ticketCode = inserted.ticketCode;
    } else {
      const [existing] = await tx
        .select({ id: registrations.id, status: registrations.status, ticketCode: registrations.ticketCode })
        .from(registrations)
        .where(and(eq(registrations.eventId, event.id), eq(registrations.userId, input.userId)))
        .for("update")
        .limit(1);

      if (existing.status !== "cancelled") {
        // Idempotent: double-clicks, retries and second tabs all land here.
        return { outcome: "already_registered", registrationId: existing.id, status: existing.status, ticketCode: existing.ticketCode };
      }
      // Re-registering after cancelling: reuse the row, go to the back of the queue, new ticket.
      const [revived] = await tx
        .update(registrations)
        .set({ status: "waitlisted", answers, ticketCode: newTicketCode(), createdAt: sql`now()`, checkedInAt: null, formDoneAt })
        .where(eq(registrations.id, existing.id))
        .returning({ id: registrations.id, ticketCode: registrations.ticketCode });
      regId = revived.id;
      ticketCode = revived.ticketCode;
    }

    // 3. Take a seat atomically. The WHERE clause IS the capacity check.
    const seat = await tx
      .update(events)
      .set({ confirmedCount: sql`${events.confirmedCount} + 1` })
      .where(and(eq(events.id, event.id), or(isNull(events.capacity), lt(events.confirmedCount, events.capacity))))
      .returning({ confirmedCount: events.confirmedCount });

    let status: "confirmed" | "waitlisted" = "waitlisted";
    if (seat.length === 1) {
      status = "confirmed";
      await tx.update(registrations).set({ status: "confirmed" }).where(eq(registrations.id, regId));
    } else if (!event.waitlistEnabled) {
      throw new RegistrationError("full", "This event is full"); // rolls back the claim
    }

    // 4. Side effects as data, in the same transaction.
    await enqueue(tx, `registration.${status}`, { registrationId: regId }, `reg:${regId}:${status}:${ticketCode}`);
    await audit(tx, {
      actorId: input.userId,
      action: "registration.create",
      entity: "registration",
      entityId: regId,
      after: { status, eventId: event.id },
    });

    return { outcome: status, registrationId: regId, status, ticketCode };
  });
}

export type CancelResult = { cancelled: boolean; promotedRegistrationId: string | null };

/** Cancels the user's own registration and, if it held a seat, promotes the oldest waitlisted person. */
export async function cancel(db: Db, input: { registrationId: string; userId: string }, now: Date = new Date()): Promise<CancelResult> {
  return cancelInternal(db, { registrationId: input.registrationId, ownerId: input.userId, actorId: input.userId }, now);
}

/** Staff cancelling someone's registration from the admin table (permission checked by the caller). */
/** Staff cancel. `eventId`, when given, must match the registration's event (the Console passes the event it shows). */
export async function adminCancel(db: Db, input: { registrationId: string; actorId: string; eventId?: string }, now: Date = new Date()): Promise<CancelResult> {
  return cancelInternal(db, { registrationId: input.registrationId, ownerId: null, actorId: input.actorId, eventId: input.eventId }, now);
}

async function cancelInternal(
  db: Db,
  input: { registrationId: string; ownerId: string | null; actorId: string; eventId?: string },
  now: Date,
): Promise<CancelResult> {
  return db.transaction(async (tx) => {
    // Lock the event row first, in the same order as register(). Otherwise a registration that is joining the
    // waitlist at this moment is invisible to promoteNext below, the seat is freed instead of handed on, and that
    // person stays waitlisted next to an empty seat.
    const [owner] = await tx.select({ eventId: registrations.eventId }).from(registrations).where(eq(registrations.id, input.registrationId)).limit(1);
    if (!owner || (input.eventId && owner.eventId !== input.eventId)) throw new RegistrationError("not_registered", "No active registration to cancel");
    await tx.select({ id: events.id }).from(events).where(eq(events.id, owner.eventId)).for("update").limit(1);

    // Then the registration, so two cancels (or a cancel and a check-in) can't interleave.
    const [current] = await tx
      .select({
        id: registrations.id,
        eventId: registrations.eventId,
        status: registrations.status,
        checkedInAt: registrations.checkedInAt,
        eventStatus: events.status,
        startsAt: events.startsAt,
      })
      .from(registrations)
      .innerJoin(events, eq(events.id, registrations.eventId))
      .where(
        input.ownerId
          ? and(eq(registrations.id, input.registrationId), eq(registrations.userId, input.ownerId))
          : eq(registrations.id, input.registrationId),
      )
      .for("update", { of: registrations })
      .limit(1);

    if (!current || current.status === "cancelled" || current.checkedInAt) {
      throw new RegistrationError("not_registered", "No active registration to cancel");
    }
    // A valid certificate says the person took part; cancelling behind it would leave a certificate for someone who,
    // on record, wasn't registered. Revoke the certificate first (same rule as undoing a check-in).
    const [cert] = await tx
      .select({ id: certificates.id })
      .from(certificates)
      .where(and(eq(certificates.registrationId, current.id), isNull(certificates.revokedAt)))
      .limit(1);
    if (cert) throw new RegistrationError("not_open", "This person has a certificate for the event. Revoke it first, then cancel.");
    // Members can't cancel once the event has started or is over (staff still can, e.g. to clear no-shows).
    const eventOver = current.eventStatus === "cancelled" || current.eventStatus === "completed" || current.startsAt <= now;
    if (input.ownerId && eventOver) {
      throw new RegistrationError("not_open", "This event has already started or ended, so the registration can't be cancelled");
    }

    await tx.update(registrations).set({ status: "cancelled" }).where(eq(registrations.id, current.id));

    let promotedRegistrationId: string | null = null;
    if (current.status === "confirmed") {
      // The seat passes to the next person in line; only if nobody is waiting does the count drop.
      // Never once the event has started, finished or been cancelled: a "you got a seat" email then is wrong.
      promotedRegistrationId = eventOver ? null : await promoteNext(tx, current.eventId);
      if (!promotedRegistrationId) {
        await tx
          .update(events)
          .set({ confirmedCount: sql`${events.confirmedCount} - 1` })
          .where(eq(events.id, current.eventId));
      }
    }

    await enqueue(tx, "registration.cancelled", { registrationId: current.id }, `reg:${current.id}:cancelled:${Date.now()}`);
    if (promotedRegistrationId) {
      await enqueue(tx, "registration.promoted", { registrationId: promotedRegistrationId }, `reg:${promotedRegistrationId}:promoted:${Date.now()}`);
    }
    await audit(tx, {
      actorId: input.actorId,
      action: input.ownerId ? "registration.cancel" : "registration.admin_cancel",
      entity: "registration",
      entityId: current.id,
      before: { status: current.status },
      after: { status: "cancelled", promoted: promotedRegistrationId },
    });

    return { cancelled: true, promotedRegistrationId };
  });
}
