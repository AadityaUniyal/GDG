/**
 * Admin, check-in, email-outbox and role flows against a real Postgres engine.
 */
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLog, certificates, DEFAULT_EVENT_FEATURES, resolveFeatures, DEFAULT_EVENT_THEME, events, outbox, registrations, userRoles, users } from "@gdg/core/db/schema";
import type { Mailer, MailMessage } from "@gdg/core/lib/mail";
import { createEvent as adminCreate, EventAdminError, transitionEvent, updateEvent, updateRegistrationForm } from "@gdg/core/modules/events/admin-commands";
import { getAdminOverview, listAdminEvents } from "@gdg/core/modules/events/admin-queries";
import type { EventInput } from "@gdg/core/modules/events/admin-schema";
import { getSeatInfo } from "@gdg/core/modules/events/queries";
import { grantRole, revokeRole, RoleError } from "@gdg/core/modules/members/roles";
import { drainOutbox, MAX_ATTEMPTS, pruneOutbox } from "@gdg/core/modules/notifications/outbox-worker";
import { checkIn, undoCheckIn } from "@gdg/core/modules/registrations/checkin";
import { adminCancel, cancel, register } from "@gdg/core/modules/registrations/commands";
import { listEventRegistrations, registrationCounts } from "@gdg/core/modules/registrations/admin-queries";
import { createEvent, createTestDb, createUsers, type TestDb } from "../helpers/test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => {
  await t?.close();
});

const future = (days: number, hours = 0) => new Date(Date.now() + days * 86_400_000 + hours * 3_600_000);

function input(overrides: Partial<EventInput> = {}): EventInput {
  return {
    title: "Admin test event",
    slug: `admin-test-${Math.random().toString(36).slice(2, 10)}`,
    summary: "An event created by the admin tests.",
    bodyMd: "",
    kind: "workshop",
    startsAt: future(10),
    endsAt: future(10, 3),
    venue: "CSIT Lab 3",
    isOnline: false,
    meetingUrl: null,
    externalUrl: null,
    capacity: 10,
    waitlistEnabled: true,
    registrationOpensAt: null,
    registrationClosesAt: null,
    level: null,
    topics: [],
    prepMd: "",
    theme: DEFAULT_EVENT_THEME,
    features: DEFAULT_EVENT_FEATURES,
    ...overrides,
  };
}

function captureMailer(failTimes = 0): Mailer & { sent: MailMessage[] } {
  let failures = 0;
  const sent: MailMessage[] = [];
  return {
    name: "test",
    sent,
    async send(msg) {
      if (failures < failTimes) {
        failures++;
        throw new Error("SES throttled");
      }
      sent.push(msg);
      return { id: String(sent.length) };
    },
  };
}

describe("event lifecycle", () => {
  it("create → publish → open → register → cancel event notifies everyone", async () => {
    const [admin] = await createUsers(t.db, 1);
    const { id } = await adminCreate(t.db, admin, input({ capacity: 2 }));
    const [draft] = await t.db.select().from(events).where(eq(events.id, id));
    expect(draft.status).toBe("draft");

    await transitionEvent(t.db, admin, id, "publish");
    await transitionEvent(t.db, admin, id, "open");
    const people = await createUsers(t.db, 3);
    for (const p of people) await register(t.db, { eventId: id, userId: p });
    expect(await registrationCounts(t.db, id)).toMatchObject({ confirmed: 2, waitlisted: 1 });

    const res = await transitionEvent(t.db, admin, id, "cancel");
    expect(res.notified).toBe(3);
    const jobs = await t.db.select().from(outbox).where(eq(outbox.topic, "event.cancelled"));
    expect(jobs.filter((j) => j.payload.eventId === id)).toHaveLength(3);

    const actions = (await t.db.select({ a: auditLog.action }).from(auditLog).where(eq(auditLog.entityId, id))).map((r) => r.a);
    expect(actions).toEqual(expect.arrayContaining(["event.create", "event.publish", "event.open", "event.cancel"]));
  });

  it("publishes an online event before its link exists, but refuses an ended event and illegal transitions", async () => {
    const [admin] = await createUsers(t.db, 1);
    const { id } = await adminCreate(t.db, admin, input({ isOnline: true, venue: null }));
    await expect(transitionEvent(t.db, admin, id, "publish", new Date("2100-01-01T00:00:00Z"))).rejects.toMatchObject({ code: "checklist" });
    await expect(transitionEvent(t.db, admin, id, "reopen")).rejects.toMatchObject({ code: "bad_transition" });
    await expect(transitionEvent(t.db, admin, id, "publish")).resolves.toMatchObject({ status: "published" });
  });

  it("duplicate slugs get a friendly error", async () => {
    const [admin] = await createUsers(t.db, 1);
    const i = input();
    await adminCreate(t.db, admin, i);
    await expect(adminCreate(t.db, admin, { ...i, title: "Other" })).rejects.toMatchObject({ code: "slug_taken" });
  });

  it("'Open registration now' and 'Reopen' really open, even with a future opening or a passed closing time", async () => {
    const [admin, early, late] = await createUsers(t.db, 3);
    const { id } = await adminCreate(t.db, admin, input({ registrationOpensAt: future(3), registrationClosesAt: future(5) }));
    await transitionEvent(t.db, admin, id, "open");
    expect((await register(t.db, { eventId: id, userId: early })).outcome).toBe("confirmed");

    await t.db.update(events).set({ registrationClosesAt: new Date(Date.now() - 60_000) }).where(eq(events.id, id));
    await transitionEvent(t.db, admin, id, "close");
    await transitionEvent(t.db, admin, id, "reopen");
    expect((await register(t.db, { eventId: id, userId: late })).outcome).toBe("confirmed");
  });

  it("can't unpublish once people registered", async () => {
    const [admin, p] = await createUsers(t.db, 2);
    const { id } = await adminCreate(t.db, admin, input());
    await transitionEvent(t.db, admin, id, "open");
    await register(t.db, { eventId: id, userId: p });
    await expect(transitionEvent(t.db, admin, id, "unpublish")).rejects.toBeInstanceOf(EventAdminError);
  });
});

describe("details and hub settings", () => {
  it("saving Details keeps hub settings changed meanwhile elsewhere, and still applies what the form changed", async () => {
    const [admin] = await createUsers(t.db, 1);
    const opened = { ...DEFAULT_EVENT_FEATURES, hub: true, leaderboard: true };
    const ev = await createEvent(t.db, { features: opened });
    // Meanwhile, on the hub's Organise page: freeze the board and set attendance points.
    await t.db.update(events).set({ features: { ...opened, leaderboardFrozen: true, attendancePoints: 7 } }).where(eq(events.id, ev.id));
    // The Details form, opened before that, changes only "projects".
    await updateEvent(t.db, admin, ev.id, input({ slug: ev.slug, startsAt: ev.startsAt, endsAt: ev.endsAt, features: { ...opened, projects: true } }), { featuresBase: opened });
    const [row] = await t.db.select({ f: events.features }).from(events).where(eq(events.id, ev.id));
    const f = resolveFeatures(row.f);
    expect(f.projects).toBe(true);
    expect(f.leaderboardFrozen).toBe(true);
    expect(f.attendancePoints).toBe(7);
    const [log] = await t.db.select().from(auditLog).where(and(eq(auditLog.entityId, ev.id), eq(auditLog.action, "event.update")));
    expect(Object.keys((log.after ?? {}) as object)).toContain("features");
  });
});

describe("capacity edits", () => {
  it("raising capacity moves the oldest waitlisted people in, in order", async () => {
    const [admin] = await createUsers(t.db, 1);
    const ev = await createEvent(t.db, { capacity: 2 });
    const people = await createUsers(t.db, 5);
    for (const p of people) await register(t.db, { eventId: ev.id, userId: p });

    const base = input({ slug: ev.slug, capacity: 4, startsAt: ev.startsAt, endsAt: ev.endsAt });
    const res = await updateEvent(t.db, admin, ev.id, base);
    expect(res.promoted).toHaveLength(2);

    const rows = await t.db.select({ userId: registrations.userId, status: registrations.status }).from(registrations).where(eq(registrations.eventId, ev.id));
    const status = Object.fromEntries(rows.map((r) => [r.userId, r.status]));
    expect(people.map((p) => status[p])).toEqual(["confirmed", "confirmed", "confirmed", "confirmed", "waitlisted"]);
    const [after] = await t.db.select({ c: events.confirmedCount }).from(events).where(eq(events.id, ev.id));
    expect(after.c).toBe(4);
  });

  it("refuses capacity below the confirmed count", async () => {
    const [admin] = await createUsers(t.db, 1);
    const ev = await createEvent(t.db, { capacity: 5 });
    for (const p of await createUsers(t.db, 3)) await register(t.db, { eventId: ev.id, userId: p });
    await expect(updateEvent(t.db, admin, ev.id, input({ slug: ev.slug, capacity: 2 }))).rejects.toMatchObject({ code: "invalid" });
  });

  it("validates and stores the registration form", async () => {
    const [admin] = await createUsers(t.db, 1);
    const ev = await createEvent(t.db);
    await expect(updateRegistrationForm(t.db, admin, ev.id, [{ id: "Bad Id", label: "", type: "text", required: true }])).rejects.toBeInstanceOf(EventAdminError);
    const saved = await updateRegistrationForm(t.db, admin, ev.id, [{ id: "year", label: "Year", type: "select", required: true, options: ["1st", "2nd"] }]);
    expect(saved).toHaveLength(1);
  });
});

describe("check-in at the door", () => {
  it("checks in once; a second scan says 'already'", async () => {
    const [staff, p] = await createUsers(t.db, 2);
    const ev = await createEvent(t.db);
    const reg = await register(t.db, { eventId: ev.id, userId: p });

    const first = await checkIn(t.db, { eventId: ev.id, ticketCode: reg.ticketCode.toLowerCase(), staffId: staff });
    expect(first.outcome).toBe("checked_in");
    const second = await checkIn(t.db, { eventId: ev.id, ticketCode: reg.ticketCode, staffId: staff });
    expect(second.outcome).toBe("already_checked_in");
  });

  it("10 volunteers scanning the same ticket at once → exactly one success", async () => {
    const [staff, p] = await createUsers(t.db, 2);
    const ev = await createEvent(t.db);
    const reg = await register(t.db, { eventId: ev.id, userId: p });
    const results = await Promise.all(Array.from({ length: 10 }, () => checkIn(t.db, { eventId: ev.id, ticketCode: reg.ticketCode, staffId: staff })));
    expect(results.filter((r) => r.outcome === "checked_in")).toHaveLength(1);
    expect(results.filter((r) => r.outcome === "already_checked_in")).toHaveLength(9);
  });

  it("explains wrong-event, waitlisted and fake tickets", async () => {
    const [staff, a, b] = await createUsers(t.db, 3);
    const ev = await createEvent(t.db, { capacity: 1 });
    const other = await createEvent(t.db);
    const ra = await register(t.db, { eventId: ev.id, userId: a });
    const rb = await register(t.db, { eventId: ev.id, userId: b });
    expect(rb.outcome).toBe("waitlisted");

    expect((await checkIn(t.db, { eventId: other.id, ticketCode: ra.ticketCode, staffId: staff })).outcome).toBe("wrong_event");
    expect((await checkIn(t.db, { eventId: ev.id, ticketCode: rb.ticketCode, staffId: staff })).outcome).toBe("not_confirmed");
    expect((await checkIn(t.db, { eventId: ev.id, ticketCode: "NOTAREALTICKETCODE00000000", staffId: staff })).outcome).toBe("not_found");
    expect((await checkIn(t.db, { eventId: ev.id, ticketCode: "x' or 1=1 --", staffId: staff })).outcome).toBe("not_found");
  });

  it("undo makes the ticket scannable again; checked-in people can't cancel", async () => {
    const [staff, p] = await createUsers(t.db, 2);
    const ev = await createEvent(t.db);
    const reg = await register(t.db, { eventId: ev.id, userId: p });
    await checkIn(t.db, { eventId: ev.id, ticketCode: reg.ticketCode, staffId: staff });
    await expect(cancel(t.db, { registrationId: reg.registrationId, userId: p })).rejects.toMatchObject({ code: "not_registered" });
    await undoCheckIn(t.db, { registrationId: reg.registrationId, staffId: staff });
    expect((await checkIn(t.db, { eventId: ev.id, ticketCode: reg.ticketCode, staffId: staff })).outcome).toBe("checked_in");
  });
});

describe("staff cancellation", () => {
  it("adminCancel frees the seat for the waitlist and is audited as admin_cancel", async () => {
    const [staff, a, b] = await createUsers(t.db, 3);
    const ev = await createEvent(t.db, { capacity: 1 });
    const ra = await register(t.db, { eventId: ev.id, userId: a });
    const rb = await register(t.db, { eventId: ev.id, userId: b });
    const res = await adminCancel(t.db, { registrationId: ra.registrationId, actorId: staff });
    expect(res.promotedRegistrationId).toBe(rb.registrationId);
    const [log] = await t.db.select().from(auditLog).where(and(eq(auditLog.entityId, ra.registrationId), eq(auditLog.action, "registration.admin_cancel")));
    expect(log.actorId).toBe(staff);
  });

  it("adminCancel refuses a registration from another event, and one with a valid certificate", async () => {
    const [staff, a] = await createUsers(t.db, 2);
    const ev = await createEvent(t.db);
    const other = await createEvent(t.db);
    const ra = await register(t.db, { eventId: ev.id, userId: a });
    await expect(adminCancel(t.db, { registrationId: ra.registrationId, actorId: staff, eventId: other.id })).rejects.toMatchObject({ code: "not_registered" });
    await t.db.insert(certificates).values({ registrationId: ra.registrationId, verifyCode: `CERT${Date.now()}`, kind: "participation" });
    await expect(adminCancel(t.db, { registrationId: ra.registrationId, actorId: staff, eventId: ev.id })).rejects.toThrow(/certificate/);
    const [row] = await t.db.select().from(registrations).where(eq(registrations.id, ra.registrationId));
    expect(row.status).toBe("confirmed");
  });

  it("search finds people by name, email or ticket and escapes LIKE wildcards", async () => {
    const ev = await createEvent(t.db);
    const [p] = await createUsers(t.db, 1);
    await register(t.db, { eventId: ev.id, userId: p });
    const [u] = await t.db.select().from(users).where(eq(users.id, p));
    expect(await listEventRegistrations(t.db, ev.id, { q: u.name })).toHaveLength(1);
    expect(await listEventRegistrations(t.db, ev.id, { q: "%" })).toHaveLength(0);
  });
});

describe("email outbox", () => {
  it("sends confirmation and waitlist emails, then marks them done", async () => {
    const ev = await createEvent(t.db, { capacity: 1, title: "Outbox test" });
    const [a, b] = await createUsers(t.db, 2);
    await register(t.db, { eventId: ev.id, userId: a });
    await register(t.db, { eventId: ev.id, userId: b });

    const mailer = captureMailer();
    let total = 0;
    for (let i = 0; i < 20; i++) {
      const r = await drainOutbox(t.db, mailer, { siteUrl: "https://gdg.example" });
      total += r.sent;
      if (r.claimed === 0) break;
    }
    const mine = mailer.sent.filter((m) => m.subject.includes("Outbox test"));
    expect(mine.map((m) => m.subject).sort()).toEqual(["You're on the waitlist: Outbox test", "You're registered: Outbox test"]);
    expect(total).toBeGreaterThanOrEqual(2);
    expect(await t.db.select().from(outbox).where(eq(outbox.status, "pending"))).toHaveLength(0);
  });

  it("skips stale emails (cancelled before the worker ran)", async () => {
    const ev = await createEvent(t.db, { title: "Stale test" });
    const [a] = await createUsers(t.db, 1);
    const reg = await register(t.db, { eventId: ev.id, userId: a });
    await cancel(t.db, { registrationId: reg.registrationId, userId: a });

    const mailer = captureMailer();
    while ((await drainOutbox(t.db, mailer)).claimed > 0) {
      /* drain everything */
    }
    const subjects = mailer.sent.filter((m) => m.subject.includes("Stale test")).map((m) => m.subject);
    expect(subjects).toEqual(["Registration cancelled: Stale test"]);
  });

  it("retries with backoff, then gives up as dead after MAX_ATTEMPTS", async () => {
    await t.db.update(outbox).set({ status: "done" }).where(eq(outbox.status, "pending"));
    const ev = await createEvent(t.db, { title: "Retry test" });
    const [a] = await createUsers(t.db, 1);
    await register(t.db, { eventId: ev.id, userId: a });

    const failing = captureMailer(Number.MAX_SAFE_INTEGER);
    let now = new Date();
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      await drainOutbox(t.db, failing, { now });
      now = new Date(now.getTime() + 61 * 60_000); // jump past the backoff
    }
    const [job] = await t.db.select().from(outbox).where(eq(outbox.dedupeKey, (await t.db.select({ k: outbox.dedupeKey }).from(outbox).orderBy(outbox.id)).at(-1)!.k!));
    expect(job.status).toBe("dead");
    expect(job.attempts).toBe(MAX_ATTEMPTS);
    expect(job.lastError).toContain("throttled");
  });

  it("two workers draining at once never send the same email twice", async () => {
    await t.db.update(outbox).set({ status: "done" }).where(eq(outbox.status, "pending"));
    const ev = await createEvent(t.db, { capacity: 100, title: "Parallel test" });
    for (const p of await createUsers(t.db, 20)) await register(t.db, { eventId: ev.id, userId: p });
    const m1 = captureMailer();
    const m2 = captureMailer();
    await Promise.all([drainOutbox(t.db, m1, { batch: 15 }), drainOutbox(t.db, m2, { batch: 15 })]);
    await Promise.all([drainOutbox(t.db, m1, { batch: 15 }), drainOutbox(t.db, m2, { batch: 15 })]);
    const to = [...m1.sent, ...m2.sent].filter((m) => m.subject.includes("Parallel test")).map((m) => m.to);
    expect(to).toHaveLength(20);
    expect(new Set(to).size).toBe(20);
  });
});

describe("roles", () => {
  it("lead grants core; can't grant admin; can't revoke own role", async () => {
    const [lead, target] = await createUsers(t.db, 2);
    const [u] = await t.db.select().from(users).where(eq(users.id, target));
    await grantRole(t.db, { id: lead, roles: ["lead"] }, u.email.toUpperCase(), "core");
    const roles = (await t.db.select().from(userRoles).where(eq(userRoles.userId, target))).map((r) => r.role);
    expect(roles).toContain("core");

    await expect(grantRole(t.db, { id: lead, roles: ["lead"] }, u.email, "admin")).rejects.toBeInstanceOf(RoleError);
    await expect(grantRole(t.db, { id: lead, roles: ["lead"] }, u.email, "core")).rejects.toThrow(/already/);
    await expect(revokeRole(t.db, { id: lead, roles: ["lead"] }, lead, "lead")).rejects.toThrow(/own/);
    await revokeRole(t.db, { id: lead, roles: ["lead"] }, target, "core");
    expect((await t.db.select().from(userRoles).where(eq(userRoles.userId, target))).map((r) => r.role)).not.toContain("core");
  });

  it("lead hands out event head for an event and takes it back afterwards", async () => {
    const [lead, target] = await createUsers(t.db, 2);
    const [u] = await t.db.select().from(users).where(eq(users.id, target));
    await grantRole(t.db, { id: lead, roles: ["lead"] }, u.email, "event_head");
    expect((await t.db.select().from(userRoles).where(eq(userRoles.userId, target))).map((r) => r.role)).toContain("event_head");
    await expect(grantRole(t.db, { id: target, roles: ["event_head"] }, u.email, "core")).rejects.toThrow(/can't grant the Core team role/);
    await revokeRole(t.db, { id: lead, roles: ["lead"] }, target, "event_head");
    expect((await t.db.select().from(userRoles).where(eq(userRoles.userId, target))).map((r) => r.role)).not.toContain("event_head");
  });

  it("grant needs an existing account", async () => {
    const [lead] = await createUsers(t.db, 1);
    await expect(grantRole(t.db, { id: lead, roles: ["admin"] }, "nobody@example.com", "core")).rejects.toThrow(/sign in once/);
  });
});

describe("dashboard counts (regression: correlated subqueries)", () => {
  it("seat info, admin list and overview count waitlist and check-ins per event", async () => {
    const [staff] = await createUsers(t.db, 1);
    const ev = await createEvent(t.db, { capacity: 2 });
    const other = await createEvent(t.db, { capacity: 1 });
    const people = await createUsers(t.db, 5);
    const regs = [];
    for (const p of people) regs.push(await register(t.db, { eventId: ev.id, userId: p }));
    await register(t.db, { eventId: other.id, userId: people[0] });
    await register(t.db, { eventId: other.id, userId: people[1] });
    await checkIn(t.db, { eventId: ev.id, ticketCode: regs[0].ticketCode, staffId: staff });

    expect(await getSeatInfo(t.db, ev.id)).toMatchObject({ capacity: 2, confirmedCount: 2, waitlisted: 3 });
    expect(await getSeatInfo(t.db, other.id)).toMatchObject({ confirmedCount: 1, waitlisted: 1 });

    const row = (await listAdminEvents(t.db)).find((e) => e.id === ev.id)!;
    expect(row).toMatchObject({ waitlisted: 3, checkedIn: 1 });

    const overview = await getAdminOverview(t.db, new Date());
    expect(overview.upcoming).toBeGreaterThanOrEqual(2);
    expect(overview.checkIns).toBeGreaterThanOrEqual(1);
  });
});

describe("outbox pruning", () => {
  it("removes only sent rows older than 30 days; recent, pending and dead rows stay", async () => {
    const now = new Date();
    const old = new Date(now.getTime() - 40 * 86_400_000);
    const tag = `prune-${Date.now()}`;
    await t.db.insert(outbox).values([
      { topic: tag, payload: {}, status: "done", createdAt: old },
      { topic: tag, payload: {}, status: "dead", createdAt: old },
      { topic: tag, payload: {}, status: "pending", createdAt: old, runAfter: new Date(now.getTime() + 86_400_000) },
      { topic: tag, payload: {}, status: "done", createdAt: now },
    ]);
    expect(await pruneOutbox(t.db, now)).toBeGreaterThanOrEqual(1);
    const left = await t.db.select({ status: outbox.status }).from(outbox).where(eq(outbox.topic, tag));
    expect(left.map((r) => r.status).sort()).toEqual(["dead", "done", "pending"]);
  });
});
