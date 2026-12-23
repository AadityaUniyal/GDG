/**
 * Event platform foundations against a real Postgres engine: owner bootstrap, event settings columns, and the
 * constraints on challenges, submissions and the points ledger.
 */
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  announcements,
  auditLog,
  challenges,
  DEFAULT_EVENT_FEATURES,
  DEFAULT_EVENT_THEME,
  pointsLedger,
  submissions,
  userRoles,
  users,
} from "@gdg/core/db/schema";
import { listForViewer } from "@gdg/core/modules/announcements/service";
import { ensureOwnerAdmin, parseOwnerEmails } from "@gdg/core/lib/auth/owner";
import { createEvent, createTestDb, createUsers, type TestDb } from "../helpers/test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => {
  await t?.close();
});

/** Expect a write to fail on a CHECK/UNIQUE constraint (the message names it). */
async function rejects(p: Promise<unknown>, constraint: string) {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err, `expected ${constraint} to reject`).toBeTruthy();
  const text = `${String((err as Error).message)} ${String((err as { cause?: Error }).cause?.message ?? "")}`;
  expect(text).toContain(constraint);
}

describe("owner bootstrap", () => {
  it("grants admin once to a verified owner email, and audits it", async () => {
    const [id] = await createUsers(t.db, 1);
    const [u] = await t.db.update(users).set({ emailVerified: true }).where(eq(users.id, id)).returning();
    const owners = parseOwnerEmails(u.email.toUpperCase());

    expect(await ensureOwnerAdmin(t.db, u, { owners })).toBe(true);
    expect(await ensureOwnerAdmin(t.db, u, { owners })).toBe(false); // second sign-in: no-op

    const roles = await t.db.select().from(userRoles).where(and(eq(userRoles.userId, id), eq(userRoles.role, "admin")));
    expect(roles).toHaveLength(1);
    const logs = await t.db.select().from(auditLog).where(and(eq(auditLog.entityId, id), eq(auditLog.action, "role.grant")));
    expect(logs).toHaveLength(1);
    expect(logs[0].actorId).toBeNull();
    expect(logs[0].after).toEqual({ role: "admin", via: "owner_emails" });
  });

  it("does nothing for other emails or an unverified owner email", async () => {
    const [a, b] = await createUsers(t.db, 2);
    const [ua] = await t.db.select().from(users).where(eq(users.id, a));
    const [ub] = await t.db.select().from(users).where(eq(users.id, b));
    const owners = parseOwnerEmails(ub.email);

    expect(await ensureOwnerAdmin(t.db, { ...ua, emailVerified: true }, { owners })).toBe(false);
    expect(await ensureOwnerAdmin(t.db, ub, { owners })).toBe(false); // unverified
    const admins = await t.db.select().from(userRoles).where(and(eq(userRoles.role, "admin"), sql`${userRoles.userId} in (${a}, ${b})`));
    expect(admins).toHaveLength(0);

    // Local dev login (never on in production) may bootstrap an unverified email.
    expect(await ensureOwnerAdmin(t.db, ub, { owners, allowUnverified: true })).toBe(true);
  });
});

describe("event settings columns", () => {
  it("new events get the default theme and features", async () => {
    const ev = await createEvent(t.db);
    expect(ev.theme).toEqual(DEFAULT_EVENT_THEME);
    expect(ev.features).toEqual(DEFAULT_EVENT_FEATURES);
  });
});

describe("challenges, submissions and points", () => {
  it("enforces challenge rules", async () => {
    const ev = await createEvent(t.db);
    const ok = { eventId: ev.id, title: "Ship a widget", points: 50 };
    const [c] = await t.db.insert(challenges).values(ok).returning();
    expect(c.accepts).toEqual(["link"]);
    expect(c.opensAt).toBeNull(); // draft until opened

    await rejects(t.db.insert(challenges).values({ ...ok, points: -1 }), "challenges_points_range");
    await rejects(t.db.insert(challenges).values({ ...ok, title: "x" }), "challenges_title_length");
    await rejects(t.db.insert(challenges).values({ ...ok, accepts: ["video"] }), "challenges_accepts_valid");
    await rejects(t.db.insert(challenges).values({ ...ok, accepts: ["file"] }), "challenges_file_kinds_needed");
    const opens = new Date();
    await rejects(t.db.insert(challenges).values({ ...ok, opensAt: opens, dueAt: opens }), "challenges_due_after_open");
  });

  it("allows one submission per person per challenge, with sane content", async () => {
    const ev = await createEvent(t.db);
    const [u1, u2] = await createUsers(t.db, 2);
    const [c] = await t.db.insert(challenges).values({ eventId: ev.id, title: "Share your repo", points: 20 }).returning();

    await t.db.insert(submissions).values({ challengeId: c.id, userId: u1, url: "https://github.com/x/y" });
    await rejects(t.db.insert(submissions).values({ challengeId: c.id, userId: u1, url: "https://github.com/x/z" }), "submissions_one_per_user");
    await rejects(t.db.insert(submissions).values({ challengeId: c.id, userId: u2 }), "submissions_has_content");
    await rejects(t.db.insert(submissions).values({ challengeId: c.id, userId: u2, url: "javascript:alert(1)" }), "submissions_url_https");
    await rejects(
      t.db.insert(submissions).values({ challengeId: c.id, userId: u2, fileKey: "k", fileType: "application/pdf", fileBytes: 3 * 1024 * 1024 }),
      "submissions_file_size",
    );
    await rejects(t.db.insert(submissions).values({ challengeId: c.id, userId: u2, fileKey: "k" }), "submissions_file_complete");
    await rejects(
      t.db.insert(submissions).values({ challengeId: c.id, userId: u2, text: "done", status: "accepted" }),
      "submissions_awarded_when_accepted",
    );
  });

  it("scores a submission at most once; manual points need no source", async () => {
    const ev = await createEvent(t.db);
    const [u] = await createUsers(t.db, 1);
    const [c] = await t.db.insert(challenges).values({ eventId: ev.id, title: "Quiz", points: 10 }).returning();
    const [s] = await t.db
      .insert(submissions)
      .values({ challengeId: c.id, userId: u, text: "42", status: "accepted", awarded: 10 })
      .returning();

    const row = { eventId: ev.id, userId: u, delta: 10, reason: "Quiz", source: "submission" as const, sourceId: s.id };
    await t.db.insert(pointsLedger).values(row);
    await rejects(t.db.insert(pointsLedger).values(row), "points_ledger_one_per_source");
    await rejects(t.db.insert(pointsLedger).values({ ...row, sourceId: null }), "points_ledger_source_id");

    const manual = { eventId: ev.id, userId: u, reason: "Helped others", source: "manual" as const };
    await t.db.insert(pointsLedger).values([{ ...manual, delta: 5 }, { ...manual, delta: -2 }]);
    await rejects(t.db.insert(pointsLedger).values({ ...manual, delta: 1, sourceId: s.id }), "points_ledger_source_id");

    const [total] = await t.db
      .select({ points: sql<number>`sum(${pointsLedger.delta})::int` })
      .from(pointsLedger)
      .where(and(eq(pointsLedger.eventId, ev.id), eq(pointsLedger.userId, u)));
    expect(total.points).toBe(13);
  });
});

describe("event announcements", () => {
  it("stay out of the chapter-wide feed", async () => {
    const ev = await createEvent(t.db);
    const publishedAt = new Date(Date.now() - 60_000);
    await t.db.insert(announcements).values([
      { title: "Chapter news", body: "For everyone", publishedAt },
      { title: "Hub only news", body: "For this event", publishedAt, eventId: ev.id, tone: "reminder" },
    ]);
    const feed = await listForViewer(t.db, { isStaff: true, now: new Date(), limit: 50 });
    const titles = feed.map((a) => a.title);
    expect(titles).toContain("Chapter news");
    expect(titles).not.toContain("Hub only news");
  });
});
