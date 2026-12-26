/**
 * Event management commands (admin). Every change is audited in the same transaction.
 * Authorisation is checked by the caller (server action) with `requirePermission`.
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { events, registrations, resolveFeatures } from "@gdg/core/db/schema";
import type { EventStatus, FormQuestion } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db } from "@gdg/core/lib/db/types";
import { enqueue } from "@gdg/core/lib/outbox";
import { fillSeats } from "@gdg/core/modules/registrations/waitlist";
import { publishChecklist, registrationFormSchema, type EventInput } from "./admin-schema";

export type EventAdminErrorCode = "not_found" | "slug_taken" | "invalid" | "bad_transition" | "checklist";

export class EventAdminError extends Error {
  constructor(
    public code: EventAdminErrorCode,
    message: string,
    public details?: string[],
  ) {
    super(message);
    this.name = "EventAdminError";
  }
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

export async function createEvent(db: Db, actorId: string, input: EventInput): Promise<{ id: string; slug: string }> {
  try {
    return await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(events)
        .values({
          ...input,
          features: { ...input.features, leaderboardFrozenAt: input.features.leaderboardFrozen ? new Date().toISOString() : null },
          status: "draft",
          createdBy: actorId,
        })
        .returning({ id: events.id, slug: events.slug });
      await audit(tx, { actorId, action: "event.create", entity: "event", entityId: row.id, after: { slug: row.slug, title: input.title } });
      return row;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new EventAdminError("slug_taken", "That URL slug is already used by another event");
    throw err;
  }
}

/** Order-independent equality for audit diffs and the features merge: dates by time, objects by sorted-key JSON. */
function same(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown =>
    v instanceof Date
      ? v.toISOString()
      : Array.isArray(v)
        ? v.map(norm)
        : v && typeof v === "object"
          ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, norm((v as Record<string, unknown>)[k])]))
          : (v ?? null);
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}

/**
 * `featuresBase`: the hub settings as the form showed them when it was opened. A setting the organiser didn't touch
 * keeps its saved value, so saving Details never undoes a change made meanwhile on the hub's Organise page.
 */
export async function updateEvent(
  db: Db,
  actorId: string,
  eventId: string,
  input: EventInput,
  opts: { featuresBase?: EventInput["features"] } = {},
): Promise<{ slug: string; previousSlug: string; promoted: string[] }> {
  try {
    return await db.transaction(async (tx) => {
      const [current] = await tx.select().from(events).where(eq(events.id, eventId)).for("update").limit(1);
      if (!current) throw new EventAdminError("not_found", "Event not found");
      if (current.status === "cancelled" || current.status === "completed") {
        // Editing would re-run seat filling and could email waitlisted people about a dead event.
        throw new EventAdminError("invalid", `This event is ${current.status}, so it can't be edited`);
      }

      if (input.capacity !== null && input.capacity < current.confirmedCount) {
        throw new EventAdminError(
          "invalid",
          `Capacity can't go below the ${current.confirmedCount} people already confirmed. Cancel registrations first.`,
        );
      }
      if (current.status !== "draft" && input.slug !== current.slug && current.publishedAt) {
        // Changing a public URL breaks links already shared on Instagram/WhatsApp.
        throw new EventAdminError("invalid", "The URL of a published event can't change");
      }

      // Keep the moment the board was frozen; a new freeze starts now, unfreezing clears it.
      const before = resolveFeatures(current.features);
      const base = opts.featuresBase;
      const merged = base
        ? (Object.fromEntries(
            Object.entries(input.features).map(([k, v]) => [k, same(v, base[k as keyof typeof base]) ? before[k as keyof typeof before] : v]),
          ) as typeof input.features)
        : input.features;
      input = {
        ...input,
        features: {
          ...merged,
          leaderboardFrozenAt: merged.leaderboardFrozen ? (before.leaderboardFrozenAt ?? new Date().toISOString()) : null,
        },
      };
      await tx.update(events).set(input).where(eq(events.id, eventId));
      const promoted = await fillSeats(tx, eventId);

      const changed = Object.fromEntries(
        Object.entries(input).filter(([k, v]) => !same(current[k as keyof typeof current], v)),
      );
      await audit(tx, {
        actorId,
        action: "event.update",
        entity: "event",
        entityId: eventId,
        before: Object.fromEntries(Object.keys(changed).map((k) => [k, current[k as keyof typeof current]])),
        after: { ...changed, promoted: promoted.length || undefined },
      });
      return { slug: input.slug, previousSlug: current.slug, promoted };
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new EventAdminError("slug_taken", "That URL slug is already used by another event");
    throw err;
  }
}

export async function updateRegistrationForm(db: Db, actorId: string, eventId: string, questions: unknown): Promise<FormQuestion[]> {
  const parsed = registrationFormSchema.safeParse(questions);
  if (!parsed.success) {
    throw new EventAdminError("invalid", "The form has problems", parsed.error.issues.map((i) => i.message));
  }
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select({ id: events.id, form: events.registrationForm })
      .from(events)
      .where(eq(events.id, eventId))
      .for("update")
      .limit(1);
    if (!current) throw new EventAdminError("not_found", "Event not found");
    await tx.update(events).set({ registrationForm: parsed.data }).where(eq(events.id, eventId));
    await audit(tx, {
      actorId,
      action: "event.form.update",
      entity: "event",
      entityId: eventId,
      before: { questions: current.form.map((q) => q.id) },
      after: { questions: parsed.data.map((q) => q.id) },
    });
    return parsed.data;
  });
}

export type EventTransition = "publish" | "open" | "close" | "reopen" | "complete" | "cancel" | "unpublish";

const TRANSITIONS: Record<EventTransition, { from: EventStatus[]; to: EventStatus }> = {
  publish: { from: ["draft"], to: "published" },
  open: { from: ["draft", "published"], to: "registration_open" },
  close: { from: ["published", "registration_open"], to: "registration_closed" },
  reopen: { from: ["registration_closed"], to: "registration_open" },
  complete: { from: ["published", "registration_open", "registration_closed"], to: "completed" },
  cancel: { from: ["draft", "published", "registration_open", "registration_closed"], to: "cancelled" },
  unpublish: { from: ["published", "registration_open", "registration_closed"], to: "draft" },
};

export function allowedTransitions(status: EventStatus): EventTransition[] {
  return (Object.keys(TRANSITIONS) as EventTransition[]).filter((t) => TRANSITIONS[t].from.includes(status));
}

export async function transitionEvent(
  db: Db,
  actorId: string,
  eventId: string,
  transition: EventTransition,
  now: Date = new Date(),
): Promise<{ slug: string; status: EventStatus; notified: number }> {
  return db.transaction(async (tx) => {
    const [ev] = await tx.select().from(events).where(eq(events.id, eventId)).for("update").limit(1);
    if (!ev) throw new EventAdminError("not_found", "Event not found");
    const rule = TRANSITIONS[transition];
    if (!rule.from.includes(ev.status)) {
      throw new EventAdminError("bad_transition", `Can't ${transition} an event that is ${ev.status.replaceAll("_", " ")}`);
    }

    if (transition === "publish" || (transition === "open" && ev.status === "draft")) {
      const problems = publishChecklist(ev, now);
      if (problems.length) throw new EventAdminError("checklist", "Finish the checklist before publishing", problems);
    }

    let notified = 0;
    if (transition === "unpublish") {
      const [anyReg] = await tx.select({ id: registrations.id }).from(registrations).where(eq(registrations.eventId, eventId)).limit(1);
      if (anyReg) throw new EventAdminError("bad_transition", "People have registered, so cancel the event instead of unpublishing it");
    }
    if (transition === "cancel") {
      const active = await tx
        .select({ id: registrations.id })
        .from(registrations)
        .where(and(eq(registrations.eventId, eventId), inArray(registrations.status, ["confirmed", "waitlisted"])));
      for (const r of active) {
        await enqueue(tx, "event.cancelled", { registrationId: r.id, eventId }, `event:${eventId}:cancelled:${r.id}`);
      }
      notified = active.length;
      // Cancel the tickets too. Left "confirmed", they kept showing as live tickets with a QR in GDG Pass,
      // still scanned at the door, and a member cancelling one promoted a waitlisted person into a
      // cancelled event. (The event.cancelled email doesn't depend on the ticket's status.)
      if (active.length) {
        await tx
          .update(registrations)
          .set({ status: "cancelled" })
          // Anyone already checked in was there; the schema keeps those confirmed.
          .where(and(inArray(registrations.id, active.map((r) => r.id)), isNull(registrations.checkedInAt)));
      }
    }

    const publishedAt = ev.publishedAt ?? (rule.to !== "draft" && rule.to !== "cancelled" ? now : null);
    // "Open registration now" and "Reopen" mean now: a future opening time or a passed closing time would otherwise
    // keep registration shut (registrationState checks the times before the status) while the Console said "open".
    const opening = transition === "open" || transition === "reopen";
    const timing = opening
      ? {
          ...(ev.registrationOpensAt && ev.registrationOpensAt > now ? { registrationOpensAt: null } : {}),
          ...(ev.registrationClosesAt && ev.registrationClosesAt <= now ? { registrationClosesAt: null } : {}),
        }
      : {};
    await tx
      .update(events)
      // After a cancel only checked-in tickets stay confirmed; keep the counter equal to them.
      .set({
        status: rule.to,
        publishedAt,
        ...timing,
        ...(transition === "cancel"
          ? { confirmedCount: sql<number>`(select count(*)::int from "registrations" r where r."event_id" = ${eventId} and r."status" = 'confirmed')` }
          : {}),
      })
      .where(eq(events.id, eventId));
    await audit(tx, {
      actorId,
      action: `event.${transition}`,
      entity: "event",
      entityId: eventId,
      before: { status: ev.status, ...(Object.keys(timing).length ? { registrationOpensAt: ev.registrationOpensAt, registrationClosesAt: ev.registrationClosesAt } : {}) },
      after: { status: rule.to, notified: notified || undefined, ...timing },
    });
    return { slug: ev.slug, status: rule.to, notified };
  });
}
