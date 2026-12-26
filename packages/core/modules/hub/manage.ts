import "server-only";
/**
 * Hub set-up commands: event staff, day banners, session meeting links and event announcements. Callers check
 * permission with `requireHubStaff`; every change is audited in the same transaction.
 */
import { and, asc, eq, gt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import {
  announcements,
  challenges,
  EVENT_COLOURS,
  eventDays,
  eventSessions,
  eventStaff,
  events,
  PIXEL_MOODS,
  users,
} from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";
import { UserFacingError } from "@gdg/core/lib/errors";
import { MEETING_LINK_MAX, normaliseMeetingLink } from "./links";

/* ───────────────────────── Staff ───────────────────────── */

export async function listStaff(db: DbOrTx, eventId: string) {
  return db
    .select({ userId: eventStaff.userId, role: eventStaff.role, name: users.name, email: users.email })
    .from(eventStaff)
    .innerJoin(users, eq(users.id, eventStaff.userId))
    .where(eq(eventStaff.eventId, eventId))
    .orderBy(asc(eventStaff.role), asc(users.name));
}

/**
 * The events someone helps run as event staff (organiser or mentor), drafts included, until a month after they end.
 * Chapter leads reach every hub from the Console; this is how event-only staff find theirs (GDG Pass → Events).
 */
export async function listStaffedEvents(db: DbOrTx, userId: string, now = new Date()) {
  return db
    .select({ id: events.id, slug: events.slug, title: events.title, status: events.status, startsAt: events.startsAt, endsAt: events.endsAt, timezone: events.timezone, role: eventStaff.role })
    .from(eventStaff)
    .innerJoin(events, eq(events.id, eventStaff.eventId))
    .where(and(eq(eventStaff.userId, userId), ne(events.status, "cancelled"), gt(events.endsAt, new Date(now.getTime() - 30 * 86_400_000))))
    .orderBy(asc(events.startsAt));
}

export const staffInputSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter the person's account email"),
  role: z.enum(["organiser", "mentor"], { message: "Pick a role" }),
});

/**
 * Organisers can't overrule each other: only a chapter lead may demote or remove another organiser. Anyone may step
 * down themselves. Mentors can be changed by any organiser.
 */
async function guardOrganiser(tx: DbOrTx, actor: StaffActor, eventId: string, userId: string, change: "demote" | "remove") {
  if (actor.isLead || userId === actor.id) return;
  const [current] = await tx.select({ role: eventStaff.role }).from(eventStaff).where(and(eq(eventStaff.eventId, eventId), eq(eventStaff.userId, userId))).limit(1);
  if (current?.role === "organiser") {
    throw new UserFacingError(change === "remove" ? "Only a chapter lead can remove another organiser." : "Only a chapter lead can change another organiser's role.");
  }
}

/** Who is changing the team: their id, and whether they are a chapter lead (events:manage). */
export type StaffActor = { id: string; isLead: boolean };

/** Adds (or changes the role of) a person who already has an account. */
export async function addStaff(db: Db, actor: StaffActor, eventId: string, input: z.output<typeof staffInputSchema>) {
  const actorId = actor.id;
  return db.transaction(async (tx) => {
    const [person] = await tx.select({ id: users.id, name: users.name }).from(users).where(eq(users.email, input.email)).limit(1);
    if (!person) throw new UserFacingError("No account uses that email yet. Ask them to sign in once, then add them.");
    if (input.role === "mentor") await guardOrganiser(tx, actor, eventId, person.id, "demote");
    await tx
      .insert(eventStaff)
      .values({ eventId, userId: person.id, role: input.role, grantedBy: actorId })
      .onConflictDoUpdate({ target: [eventStaff.eventId, eventStaff.userId], set: { role: input.role, grantedBy: actorId } });
    await audit(tx, { actorId, action: "hub.staff.set", entity: "event", entityId: eventId, after: { userId: person.id, role: input.role } });
    return person.name;
  });
}

export async function removeStaff(db: Db, actor: StaffActor, eventId: string, userId: string) {
  const actorId = actor.id;
  return db.transaction(async (tx) => {
    await guardOrganiser(tx, actor, eventId, userId, "remove");
    const [row] = await tx
      .delete(eventStaff)
      .where(and(eq(eventStaff.eventId, eventId), eq(eventStaff.userId, userId)))
      .returning({ role: eventStaff.role });
    if (!row) throw new UserFacingError("They were already removed.");
    await audit(tx, { actorId, action: "hub.staff.remove", entity: "event", entityId: eventId, before: { userId, role: row.role } });
  });
}

/* ───────────────────────── Day banners ───────────────────────── */

const ctaTarget = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(https:\/\/\S+|task:[0-9a-f-]{36}|session:[0-9a-f-]{36})$/i.test(v), "A web link for the button must start with https://");

export const dayInputSchema = z
  .object({
    slot: z.enum(["before", "day", "after"]),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    stage: z.string().trim().min(1, "Give the day a short stage name").max(40),
    headline: z.string().trim().min(1, "Write a headline").max(140),
    bodyMd: z.string().trim().max(2000).default(""),
    mood: z.enum(PIXEL_MOODS).default("happy"),
    colour: z.enum(EVENT_COLOURS).default("green"),
    ctaLabel: z.string().trim().max(40).default(""),
    ctaTarget: ctaTarget.default(""),
  })
  .superRefine((d, ctx) => {
    if (d.slot === "day" && !d.day) ctx.addIssue({ code: "custom", path: ["day"], message: "Pick the date this banner is for" });
    if (Boolean(d.ctaLabel) !== Boolean(d.ctaTarget)) {
      ctx.addIssue({ code: "custom", path: ["ctaLabel"], message: "A button needs both a label and a link" });
    }
  });
export type DayInput = z.output<typeof dayInputSchema>;

/** Creates or replaces the banner for one slot (before, a date, or after). */
export async function saveDay(db: Db, actorId: string, eventId: string, input: DayInput) {
  return db.transaction(async (tx) => {
    const [event] = await tx.select({ startsAt: events.startsAt, endsAt: events.endsAt }).from(events).where(eq(events.id, eventId)).limit(1);
    if (!event) throw new UserFacingError("Event not found");
    // A button can open one of this event's tasks or join one of its sessions; check the target is really ours.
    const [kind, targetId] = input.ctaTarget.split(":");
    if ((kind === "task" || kind === "session") && targetId) {
      const [found] =
        kind === "task"
          ? await tx.select({ id: challenges.id }).from(challenges).where(and(eq(challenges.id, targetId), eq(challenges.eventId, eventId))).limit(1)
          : await tx.select({ id: eventSessions.id }).from(eventSessions).where(and(eq(eventSessions.id, targetId), eq(eventSessions.eventId, eventId))).limit(1);
      if (!found) throw new UserFacingError(`That ${kind} isn't part of this event any more. Pick another for the button.`);
    }
    const day = input.slot === "day" ? input.day : null;
    const values = {
      eventId,
      slot: input.slot,
      day,
      stage: input.stage,
      headline: input.headline,
      bodyMd: input.bodyMd,
      mood: input.mood,
      colour: input.colour,
      ctaLabel: input.ctaLabel || null,
      ctaTarget: input.ctaTarget || null,
      updatedBy: actorId,
    };
    const [existing] = await tx
      .select({ id: eventDays.id })
      .from(eventDays)
      .where(and(eq(eventDays.eventId, eventId), eq(eventDays.slot, input.slot), day ? eq(eventDays.day, day) : sql`${eventDays.day} is null`))
      .limit(1);
    if (existing) await tx.update(eventDays).set({ ...values, updatedAt: new Date() }).where(eq(eventDays.id, existing.id));
    else await tx.insert(eventDays).values(values);
    await audit(tx, { actorId, action: "hub.day.save", entity: "event", entityId: eventId, after: { slot: input.slot, day, headline: input.headline } });
  });
}

export async function removeDay(db: Db, actorId: string, eventId: string, dayId: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .delete(eventDays)
      .where(and(eq(eventDays.id, dayId), eq(eventDays.eventId, eventId)))
      .returning({ slot: eventDays.slot, day: eventDays.day });
    if (!row) throw new UserFacingError("That banner was already removed.");
    await audit(tx, { actorId, action: "hub.day.remove", entity: "event", entityId: eventId, before: row });
  });
}

/* ───────────────────────── Sessions: meeting links ────────────────────── */

/** Sessions with their own meeting link, the event's default link and what participants will actually open. */
export async function listHubSessions(db: DbOrTx, eventId: string) {
  const [[event], rows] = await Promise.all([
    db.select({ meetingUrl: events.meetingUrl }).from(events).where(eq(events.id, eventId)).limit(1),
    db
      .select({
        id: eventSessions.id,
        title: eventSessions.title,
        description: eventSessions.description,
        startsAt: eventSessions.startsAt,
        endsAt: eventSessions.endsAt,
        meetUrl: eventSessions.meetUrl,
        recordingUrl: eventSessions.recordingUrl,
        liveOverride: eventSessions.liveOverride,
      })
      .from(eventSessions)
      .where(eq(eventSessions.eventId, eventId))
      .orderBy(asc(eventSessions.startsAt)),
  ]);
  const fallback = event?.meetingUrl ?? null;
  return rows.map((s) => ({ ...s, joinUrl: s.meetUrl ?? fallback, usesEventLink: !s.meetUrl && Boolean(fallback) }));
}
export type HubSession = Awaited<ReturnType<typeof listHubSessions>>[number];

export const sessionHubInputSchema = z.object({
  meet: z
    .string()
    .trim()
    .max(MEETING_LINK_MAX, "That meeting link is too long")
    .transform((v, ctx) => {
      if (!v) return null;
      const url = normaliseMeetingLink(v);
      if (!url) ctx.addIssue({ code: "custom", message: "Paste a meeting link that starts with https:// (Meet, Zoom, Teams or any other), or a Meet code" });
      return url;
    }),
  recordingUrl: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => v === "" || /^https:\/\/\S+$/.test(v), "The recording link must start with https://")
    .transform((v) => v || null),
  live: z.enum(["auto", "live", "off"]).default("auto"),
});

export async function updateSessionHub(db: Db, actorId: string, eventId: string, sessionId: string, input: z.output<typeof sessionHubInputSchema>) {
  return db.transaction((tx) => applySessionLinks(tx, actorId, eventId, sessionId, input));
}

/**
 * Sets a session's meeting link, recording and live switch inside the caller's transaction, and posts the pinned
 * "new link" note when the link people join with changes close to the start.
 */
export async function applySessionLinks(tx: DbOrTx, actorId: string, eventId: string, sessionId: string, input: z.output<typeof sessionHubInputSchema>) {
  {
    const liveOverride = input.live === "auto" ? null : input.live === "live";
    const [before] = await tx
      .select({ meetUrl: eventSessions.meetUrl, startsAt: eventSessions.startsAt, title: eventSessions.title, eventLink: events.meetingUrl })
      .from(eventSessions)
      .innerJoin(events, eq(events.id, eventSessions.eventId))
      .where(and(eq(eventSessions.id, sessionId), eq(eventSessions.eventId, eventId)))
      .for("update")
      .limit(1);
    if (!before) throw new UserFacingError("That session no longer exists.");
    await tx.update(eventSessions).set({ meetUrl: input.meet, recordingUrl: input.recordingUrl, liveOverride }).where(eq(eventSessions.id, sessionId));
    await audit(tx, {
      actorId,
      action: "hub.session.update",
      entity: "event",
      entityId: eventId,
      before: { meetUrl: before.meetUrl },
      after: { sessionId, meetUrl: input.meet, recording: Boolean(input.recordingUrl), live: input.live },
    });
    // The link participants join with changed close to the start: tell them in the hub (an urgent, pinned note).
    // Compares the effective link (the session's own, else the event's), so moving a session off the event link,
    // or back onto it, counts too. Going from no link to a first link is not a change worth an alert.
    const was = before.meetUrl ?? before.eventLink;
    const after = input.meet ?? before.eventLink;
    const changed = Boolean(was && after && was !== after);
    const soon = before.startsAt.getTime() - Date.now() < 24 * 3_600_000 && before.startsAt.getTime() > Date.now() - 3_600_000;
    if (changed && soon) {
      await tx.insert(announcements).values({
        title: `New meeting link for "${before.title}"`.slice(0, 120),
        body: "The organisers changed the meeting link for this session. The Join button in the hub already uses the new one; old links in chats may not work.",
        tone: "urgent",
        eventId,
        pinned: true,
        publishedAt: new Date(),
        expiresAt: new Date(before.startsAt.getTime() + 6 * 3_600_000),
        createdBy: actorId,
      });
    }
    return { notified: changed && soon };
  }
}

/* ───────────────────────── Announcements ───────────────────────── */

export const newsInputSchema = z.object({
  title: z.string().trim().min(3, "Title is too short").max(120),
  body: z.string().trim().max(2000).default(""),
  tone: z.enum(["info", "celebrate", "reminder", "urgent"]).default("info"),
  pinned: z.boolean().default(false),
});

export async function listEventNews(db: DbOrTx, eventId: string) {
  return db
    .select({
      id: announcements.id,
      title: announcements.title,
      body: announcements.body,
      tone: announcements.tone,
      pinned: announcements.pinned,
      publishedAt: announcements.publishedAt,
      expiresAt: announcements.expiresAt,
    })
    .from(announcements)
    .where(eq(announcements.eventId, eventId))
    .orderBy(sql`${announcements.publishedAt} desc nulls first`)
    .limit(50);
}

export async function postNews(db: Db, actorId: string, eventId: string, input: z.output<typeof newsInputSchema>) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(announcements)
      .values({ ...input, eventId, publishedAt: new Date(), createdBy: actorId })
      .returning({ id: announcements.id });
    await audit(tx, { actorId, action: "hub.news.post", entity: "event", entityId: eventId, after: { id: row.id, title: input.title } });
  });
}

export async function removeNews(db: Db, actorId: string, eventId: string, newsId: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .delete(announcements)
      .where(and(eq(announcements.id, newsId), eq(announcements.eventId, eventId)))
      .returning({ title: announcements.title });
    if (!row) throw new UserFacingError("That post was already removed.");
    await audit(tx, { actorId, action: "hub.news.remove", entity: "event", entityId: eventId, before: row });
  });
}
