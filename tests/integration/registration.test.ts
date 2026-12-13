/**
 * The most important tests in the repo (DESIGN.md §20): they prove registration can't
 * oversell, duplicate or lose registrations. Never skip or delete them.
 */
import { and, count, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { events, outbox, registrations } from "@gdg/core/db/schema";
import { cancel, register } from "@gdg/core/modules/registrations/commands";
import { RegistrationError } from "@gdg/core/modules/registrations/errors";
import { createEvent, createTestDb, createUsers, type TestDb } from "../helpers/test-db";

let t: TestDb;

beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => {
  await t?.close();
});

async function statusCounts(eventId: string) {
  const rows = await t.db
    .select({ status: registrations.status, n: count() })
    .from(registrations)
    .where(eq(registrations.eventId, eventId))
    .groupBy(registrations.status);
  const map = Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
  const [ev] = await t.db.select({ confirmedCount: events.confirmedCount }).from(events).where(eq(events.id, eventId));
  return { confirmed: map.confirmed ?? 0, waitlisted: map.waitlisted ?? 0, cancelled: map.cancelled ?? 0, counter: ev.confirmedCount };
}

describe("register: capacity under a rush", () => {
  it("200 simultaneous registrations for 50 seats → exactly 50 confirmed, 150 waitlisted", async () => {
    const event = await createEvent(t.db, { capacity: 50 });
    const userIds = await createUsers(t.db, 200);

    const results = await Promise.allSettled(userIds.map((userId) => register(t.db, { eventId: event.id, userId })));

    const failures = results.filter((r) => r.status === "rejected");
    expect(failures).toEqual([]);
    const c = await statusCounts(event.id);
    expect(c.confirmed).toBe(50);
    expect(c.waitlisted).toBe(150);
    expect(c.counter).toBe(50); // denormalised counter matches reality
  });

  it("the same user clicking 10 times at once gets one registration", async () => {
    const event = await createEvent(t.db, { capacity: 5 });
    const [userId] = await createUsers(t.db, 1);

    const results = await Promise.all(Array.from({ length: 10 }, () => register(t.db, { eventId: event.id, userId })));

    expect(new Set(results.map((r) => r.registrationId)).size).toBe(1);
    expect(results.filter((r) => r.outcome === "confirmed")).toHaveLength(1);
    expect(results.filter((r) => r.outcome === "already_registered")).toHaveLength(9);
    expect((await statusCounts(event.id)).counter).toBe(1);
  });

  it("with the waitlist off, a full event rejects and leaves no row behind", async () => {
    const event = await createEvent(t.db, { capacity: 1, waitlistEnabled: false });
    const [a, b] = await createUsers(t.db, 2);

    await register(t.db, { eventId: event.id, userId: a });
    await expect(register(t.db, { eventId: event.id, userId: b })).rejects.toMatchObject({ code: "full" });

    const rows = await t.db.select().from(registrations).where(eq(registrations.eventId, event.id));
    expect(rows).toHaveLength(1);
  });

  it("unlimited events confirm everyone", async () => {
    const event = await createEvent(t.db, { capacity: null });
    const userIds = await createUsers(t.db, 30);
    await Promise.all(userIds.map((userId) => register(t.db, { eventId: event.id, userId })));
    expect((await statusCounts(event.id)).confirmed).toBe(30);
  });

  it("writes one outbox row per registration in the same transaction", async () => {
    const event = await createEvent(t.db, { capacity: 1 });
    const [a, b] = await createUsers(t.db, 2);
    const ra = await register(t.db, { eventId: event.id, userId: a });
    const rb = await register(t.db, { eventId: event.id, userId: b });

    const rows = await t.db.select({ topic: outbox.topic, payload: outbox.payload }).from(outbox);
    const mine = rows.filter((r) => [ra.registrationId, rb.registrationId].includes(String(r.payload.registrationId)));
    expect(mine.map((r) => r.topic).sort()).toEqual(["registration.confirmed", "registration.waitlisted"]);
  });
});

describe("register: validation", () => {
  it("rejects events that aren't open", async () => {
    const event = await createEvent(t.db, {
      status: "published",
      registrationOpensAt: new Date(Date.now() + 86_400_000),
    });
    const [userId] = await createUsers(t.db, 1);
    await expect(register(t.db, { eventId: event.id, userId })).rejects.toMatchObject({ code: "not_open" });
  });

  it("rejects invalid answers before touching the database", async () => {
    const event = await createEvent(t.db, {
      registrationForm: [{ id: "coc", label: "Code of Conduct", type: "checkbox", required: true }],
    });
    const [userId] = await createUsers(t.db, 1);
    const err = await register(t.db, { eventId: event.id, userId, answers: {} }).catch((e) => e);
    expect(err).toBeInstanceOf(RegistrationError);
    expect(err.code).toBe("invalid_answers");
    expect((await statusCounts(event.id)).confirmed + (await statusCounts(event.id)).waitlisted).toBe(0);
  });
});

describe("cancel and waitlist promotion", () => {
  it("cancelling a confirmed seat promotes the oldest waitlisted person; the count stays", async () => {
    const event = await createEvent(t.db, { capacity: 2 });
    const [a, b, c, d] = await createUsers(t.db, 4);
    const ra = await register(t.db, { eventId: event.id, userId: a });
    await register(t.db, { eventId: event.id, userId: b });
    const rc = await register(t.db, { eventId: event.id, userId: c }); // waitlisted first
    await register(t.db, { eventId: event.id, userId: d }); // waitlisted second

    const res = await cancel(t.db, { registrationId: ra.registrationId, userId: a });

    expect(res.promotedRegistrationId).toBe(rc.registrationId);
    expect(await statusCounts(event.id)).toMatchObject({ confirmed: 2, waitlisted: 1, cancelled: 1, counter: 2 });
  });

  it("cancelling with an empty waitlist frees the seat", async () => {
    const event = await createEvent(t.db, { capacity: 5 });
    const [a] = await createUsers(t.db, 1);
    const ra = await register(t.db, { eventId: event.id, userId: a });
    await cancel(t.db, { registrationId: ra.registrationId, userId: a });
    expect(await statusCounts(event.id)).toMatchObject({ confirmed: 0, counter: 0 });
  });

  it("cancelling a waitlisted registration doesn't change the seat count", async () => {
    const event = await createEvent(t.db, { capacity: 1 });
    const [a, b] = await createUsers(t.db, 2);
    await register(t.db, { eventId: event.id, userId: a });
    const rb = await register(t.db, { eventId: event.id, userId: b });
    await cancel(t.db, { registrationId: rb.registrationId, userId: b });
    expect(await statusCounts(event.id)).toMatchObject({ confirmed: 1, waitlisted: 0, counter: 1 });
  });

  it("users can't cancel someone else's registration", async () => {
    const event = await createEvent(t.db);
    const [a, b] = await createUsers(t.db, 2);
    const ra = await register(t.db, { eventId: event.id, userId: a });
    await expect(cancel(t.db, { registrationId: ra.registrationId, userId: b })).rejects.toMatchObject({
      code: "not_registered",
    });
  });

  it("re-registering after cancelling reuses the row, issues a new ticket and joins the back of the queue", async () => {
    const event = await createEvent(t.db, { capacity: 1 });
    const [a, b] = await createUsers(t.db, 2);
    const first = await register(t.db, { eventId: event.id, userId: a });
    await register(t.db, { eventId: event.id, userId: b }); // waitlisted
    await cancel(t.db, { registrationId: first.registrationId, userId: a }); // b promoted

    const again = await register(t.db, { eventId: event.id, userId: a });

    expect(again.registrationId).toBe(first.registrationId);
    expect(again.ticketCode).not.toBe(first.ticketCode);
    expect(again.outcome).toBe("waitlisted");
    const rows = await t.db
      .select()
      .from(registrations)
      .where(and(eq(registrations.eventId, event.id), eq(registrations.userId, a)));
    expect(rows).toHaveLength(1);
  });

  it("concurrent cancellations promote distinct people and keep the counter exact", async () => {
    const event = await createEvent(t.db, { capacity: 10 });
    const userIds = await createUsers(t.db, 20);
    const regs = [];
    for (const userId of userIds) regs.push(await register(t.db, { eventId: event.id, userId }));

    const confirmed = regs.slice(0, 10);
    const results = await Promise.all(
      confirmed.map((r, i) => cancel(t.db, { registrationId: r.registrationId, userId: userIds[i] })),
    );

    const promoted = results.map((r) => r.promotedRegistrationId).filter(Boolean);
    expect(new Set(promoted).size).toBe(10);
    expect(await statusCounts(event.id)).toMatchObject({ confirmed: 10, waitlisted: 0, cancelled: 10, counter: 10 });
  });
});

describe("database guards (defence in depth)", () => {
  it("refuses a confirmed_count above capacity even if app code is wrong", async () => {
    const event = await createEvent(t.db, { capacity: 1 });
    await expect(t.db.update(events).set({ confirmedCount: 2 }).where(eq(events.id, event.id))).rejects.toThrow();
  });
});
