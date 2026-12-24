/**
 * Event hub against a real Postgres engine: who may open a hub, the day-banner and project constraints, and
 * "I'm here" attendance rules.
 */
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { challenges, DEFAULT_EVENT_FEATURES, eventDays, eventProjects, eventSessions, eventStaff, events, pointsLedger, registrations, sessionAttendance } from "@gdg/core/db/schema";
import { AttendanceError, markAttendance } from "@gdg/core/modules/hub/attendance";
import { getHubAccess } from "@gdg/core/modules/hub/access";
import { reviewSubmission, submitTask } from "@gdg/core/modules/hub/tasks";
import { getLeaderboard, giveManualPoints } from "@gdg/core/modules/hub/points";
import { updateSessionHub } from "@gdg/core/modules/hub/manage";
import { UserFacingError } from "@gdg/core/lib/errors";
import { createEvent, createTestDb, createUsers, type TestDb } from "../helpers/test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => {
  await t?.close();
});

let n = 0;
const register = (eventId: string, userId: string, status: "confirmed" | "waitlisted" | "cancelled") =>
  t.db
    .insert(registrations)
    .values({ eventId, userId, status, ticketCode: `hub-test-${Date.now()}-${n++}` })
    .returning()
    .then((r) => r[0]);

describe("hub access", () => {
  it("lets confirmed registrants and event staff in, and keeps everyone else out", async () => {
    const event = await createEvent(t.db);
    const [confirmed, waitlisted, cancelled, stranger, organiser, mentor, lead] = await createUsers(t.db, 7);
    const reg = await register(event.id, confirmed, "confirmed");
    await register(event.id, waitlisted, "waitlisted");
    await register(event.id, cancelled, "cancelled");
    await t.db.insert(eventStaff).values([
      { eventId: event.id, userId: organiser, role: "organiser" },
      { eventId: event.id, userId: mentor, role: "mentor" },
    ]);

    expect(await getHubAccess(t.db, event.id, confirmed, [])).toEqual({ kind: "participant", registrationId: reg.id });
    expect(await getHubAccess(t.db, event.id, waitlisted, [])).toEqual({ kind: "none", reason: "waitlisted" });
    expect(await getHubAccess(t.db, event.id, cancelled, [])).toEqual({ kind: "none", reason: "cancelled" });
    expect(await getHubAccess(t.db, event.id, stranger, [])).toEqual({ kind: "none", reason: "not_registered" });
    // A volunteer can open the Console but doesn't manage events, so gets no hub access by role alone.
    expect(await getHubAccess(t.db, event.id, stranger, ["volunteer"])).toEqual({ kind: "none", reason: "not_registered" });
    expect(await getHubAccess(t.db, event.id, organiser, [])).toEqual({ kind: "staff", role: "organiser", registrationId: null });
    expect(await getHubAccess(t.db, event.id, mentor, [])).toEqual({ kind: "staff", role: "mentor", registrationId: null });
    expect(await getHubAccess(t.db, event.id, lead, ["lead"])).toEqual({ kind: "staff", role: "lead", registrationId: null });
  });

  it("keeps an organiser's role to their own event", async () => {
    const [mine, other] = [await createEvent(t.db), await createEvent(t.db)];
    const [organiser] = await createUsers(t.db, 1);
    await t.db.insert(eventStaff).values({ eventId: mine.id, userId: organiser, role: "organiser" });
    expect((await getHubAccess(t.db, other.id, organiser, [])).kind).toBe("none");
  });
});

describe("hub data rules", () => {
  it("allows one banner per day and one before/after banner per event", async () => {
    const event = await createEvent(t.db);
    await t.db.insert(eventDays).values({ eventId: event.id, slot: "before", stage: "Soon", headline: "Starts soon" });
    await expect(t.db.insert(eventDays).values({ eventId: event.id, slot: "before", stage: "x", headline: "x" })).rejects.toThrow();
    await t.db.insert(eventDays).values({ eventId: event.id, day: "2027-01-03", stage: "Discover", headline: "Day 1" });
    await expect(t.db.insert(eventDays).values({ eventId: event.id, day: "2027-01-03", stage: "x", headline: "x" })).rejects.toThrow();
  });

  it("stores repositories as owner/name only", async () => {
    const event = await createEvent(t.db);
    await t.db.insert(eventProjects).values({ eventId: event.id, repo: "flutter/samples" });
    await expect(t.db.insert(eventProjects).values({ eventId: event.id, repo: "https://github.com/a/b" })).rejects.toThrow();
  });

  it("accepts only Google Meet links for sessions", async () => {
    const event = await createEvent(t.db);
    const base = { eventId: event.id, title: "S", startsAt: new Date(), endsAt: new Date(Date.now() + 3_600_000) };
    await t.db.insert(eventSessions).values({ ...base, meetUrl: "https://meet.google.com/abc-defg-hij" });
    await expect(t.db.insert(eventSessions).values({ ...base, meetUrl: "https://example.com/meet" })).rejects.toThrow();
  });
});

describe("attendance", () => {
  it("records once, only for confirmed participants, only while the session is open", async () => {
    const event = await createEvent(t.db);
    const [me, outsider] = await createUsers(t.db, 2);
    const reg = await register(event.id, me, "confirmed");
    const start = new Date(Date.UTC(2027, 0, 3, 14, 30));
    const [s] = await t.db
      .insert(eventSessions)
      .values({ eventId: event.id, title: "Live", startsAt: start, endsAt: new Date(start.getTime() + 90 * 60_000) })
      .returning();
    const during = new Date(start.getTime() + 10 * 60_000);

    await expect(markAttendance(t.db, me, s.id, new Date(start.getTime() - 60_000))).rejects.toBeInstanceOf(AttendanceError);
    await expect(markAttendance(t.db, outsider, s.id, during)).rejects.toBeInstanceOf(AttendanceError);
    expect(await markAttendance(t.db, me, s.id, during)).toBe("marked");
    expect(await markAttendance(t.db, me, s.id, during)).toBe("already");
    const rows = await t.db.select().from(sessionAttendance).where(eq(sessionAttendance.sessionId, s.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].registrationId).toBe(reg.id);
  });
});

describe("attendance points", () => {
  it("gives the event's attendance points once per session", async () => {
    const event = await createEvent(t.db, { features: { ...DEFAULT_EVENT_FEATURES, hub: true, attendancePoints: 10 } });
    const [me] = await createUsers(t.db, 1);
    await register(event.id, me, "confirmed");
    const start = new Date(Date.UTC(2027, 0, 4, 14, 30));
    const [s] = await t.db.insert(eventSessions).values({ eventId: event.id, title: "Day 2", startsAt: start, endsAt: new Date(start.getTime() + 3_600_000) }).returning();
    const during = new Date(start.getTime() + 60_000);
    await markAttendance(t.db, me, s.id, during);
    await markAttendance(t.db, me, s.id, during);
    const rows = await t.db.select().from(pointsLedger).where(eq(pointsLedger.eventId, event.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ delta: 10, source: "attendance", userId: me });
  });
});

describe("tasks, review and the leaderboard", () => {
  const now = new Date();
  async function setup(over: Partial<typeof challenges.$inferInsert> = {}) {
    const event = await createEvent(t.db, { features: { ...DEFAULT_EVENT_FEATURES, hub: true, challenges: true, leaderboard: true } });
    const [me, other, staff] = await createUsers(t.db, 3);
    await register(event.id, me, "confirmed");
    await register(event.id, other, "confirmed");
    const [task] = await t.db
      .insert(challenges)
      .values({ eventId: event.id, title: "Assignment 1", points: 100, opensAt: new Date(now.getTime() - 3_600_000), accepts: ["link", "text"], maxAttempts: 2, ...over })
      .returning();
    return { event, me, other, staff, task };
  }

  it("only lets confirmed participants submit open tasks, within the attempt limit", async () => {
    const { task, me, staff } = await setup();
    await expect(submitTask(t.db, staff, task.id, { url: "https://example.com/a", text: null }, now)).rejects.toBeInstanceOf(UserFacingError);
    await expect(submitTask(t.db, me, task.id, { url: null, text: null }, now)).rejects.toThrow(/link/);
    expect(await submitTask(t.db, me, task.id, { url: "https://example.com/a", text: null }, now)).toEqual({ status: "pending", resubmitted: false });
    expect(await submitTask(t.db, me, task.id, { url: "https://example.com/b", text: null }, now)).toEqual({ status: "pending", resubmitted: true });
    await expect(submitTask(t.db, me, task.id, { url: "https://example.com/c", text: null }, now)).rejects.toThrow(/attempts/);
  });

  it("refuses drafts and closed tasks", async () => {
    const { task: draft, me } = await setup({ opensAt: null });
    await expect(submitTask(t.db, me, draft.id, { url: "https://example.com", text: null }, now)).rejects.toThrow(/isn't open/);
    const { task: late, me: me2 } = await setup({ dueAt: new Date(now.getTime() - 60_000), opensAt: new Date(now.getTime() - 7_200_000) });
    await expect(submitTask(t.db, me2, late.id, { url: "https://example.com", text: null }, now)).rejects.toThrow(/deadline/);
  });

  it("checks pull-request links against the task's project", async () => {
    const event = await createEvent(t.db);
    const [project] = await t.db.insert(eventProjects).values({ eventId: event.id, repo: "owner/repo" }).returning();
    const [me] = await createUsers(t.db, 1);
    await register(event.id, me, "confirmed");
    const [task] = await t.db
      .insert(challenges)
      .values({ eventId: event.id, title: "Open a PR", points: 50, opensAt: new Date(now.getTime() - 60_000), projectId: project.id, verify: "github_pr" })
      .returning();
    await expect(submitTask(t.db, me, task.id, { url: "https://github.com/owner/repo/issues/1", text: null }, now)).rejects.toThrow(/pull request/);
    await expect(submitTask(t.db, me, task.id, { url: "https://github.com/other/repo/pull/1", text: null }, now)).rejects.toThrow(/owner\/repo/);
    expect((await submitTask(t.db, me, task.id, { url: "https://github.com/owner/repo/pull/7", text: null }, now)).status).toBe("pending");
  });

  it("writes points on accept, removes them on a later rejection, and ranks only confirmed people", async () => {
    const { event, task, me, other, staff } = await setup();
    await submitTask(t.db, me, task.id, { url: "https://example.com/mine", text: null }, now);
    await submitTask(t.db, other, task.id, { url: null, text: "my answer" }, now);
    const [mine] = await t.db.select().from(challenges).where(eq(challenges.id, task.id));
    expect(mine).toBeTruthy();
    const subs = await t.db.query.submissions.findMany({ where: (s, { eq: e }) => e(s.challengeId, task.id) });
    const mySub = subs.find((s) => s.userId === me)!;
    const theirSub = subs.find((s) => s.userId === other)!;

    await reviewSubmission(t.db, staff, event.id, mySub.id, { decision: "accept", awarded: 120, note: "" }, now);
    await reviewSubmission(t.db, staff, event.id, theirSub.id, { decision: "accept", awarded: null, note: "" }, now);
    let board = await getLeaderboard(t.db, event.id);
    expect(board.map((r) => [r.userId, r.points, r.rank])).toEqual([
      [me, 120, 1],
      [other, 100, 2],
    ]);

    await reviewSubmission(t.db, staff, event.id, mySub.id, { decision: "changes", awarded: null, note: "Add a screenshot" }, now);
    board = await getLeaderboard(t.db, event.id);
    expect(board.map((r) => r.userId)).toEqual([other]);

    // Manual points need a confirmed participant; staff never appear on the board.
    const [{ email }] = await t.db.query.users.findMany({ where: (u, { eq: e }) => e(u.id, me) });
    await giveManualPoints(t.db, staff, event.id, { email, delta: 150, reason: "Best question" });
    await t.db.insert(pointsLedger).values({ eventId: event.id, userId: staff, delta: 999, reason: "test", source: "manual" });
    board = await getLeaderboard(t.db, event.id);
    expect(board.map((r) => [r.userId, r.points])).toEqual([
      [me, 150],
      [other, 100],
    ]);
  });

  it("shows a frozen board as it was at the freeze", async () => {
    const { event, me } = await setup();
    const freeze = new Date(Date.now() - 1000);
    await t.db.insert(pointsLedger).values({ eventId: event.id, userId: me, delta: 5, reason: "before", source: "manual", createdAt: new Date(freeze.getTime() - 60_000) });
    await t.db.insert(pointsLedger).values({ eventId: event.id, userId: me, delta: 7, reason: "after", source: "manual", createdAt: new Date(freeze.getTime() + 60_000) });
    expect((await getLeaderboard(t.db, event.id, { asOf: freeze }))[0].points).toBe(5);
    expect((await getLeaderboard(t.db, event.id))[0].points).toBe(12);
  });
});

describe("session Meet links", () => {
  it("stores a normalised link and posts a pinned note when it changes close to the start", async () => {
    const event = await createEvent(t.db);
    const [staff] = await createUsers(t.db, 1);
    const start = new Date(Date.now() + 2 * 3_600_000);
    const [s] = await t.db
      .insert(eventSessions)
      .values({ eventId: event.id, title: "Tonight", startsAt: start, endsAt: new Date(start.getTime() + 3_600_000), meetUrl: "https://meet.google.com/old-link-aaa" })
      .returning();
    const res = await updateSessionHub(t.db, staff, event.id, s.id, { meet: "https://meet.google.com/new-link-bbb", recordingUrl: null, live: "auto" });
    expect(res.notified).toBe(true);
    const [row] = await t.db.select().from(eventSessions).where(eq(eventSessions.id, s.id));
    expect(row.meetUrl).toBe("https://meet.google.com/new-link-bbb");
    const notes = await t.db.query.announcements.findMany({ where: (a, { eq: e }) => e(a.eventId, event.id) });
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ tone: "urgent", pinned: true });
  });

  it("compares the link people actually join with, including the event's own link", async () => {
    const event = await createEvent(t.db);
    await t.db.update(events).set({ meetingUrl: "https://meet.google.com/evt-link-aaa" }).where(eq(events.id, event.id));
    const [staff] = await createUsers(t.db, 1);
    const start = new Date(Date.now() + 2 * 3_600_000);
    const [s] = await t.db
      .insert(eventSessions)
      .values({ eventId: event.id, title: "Tonight", startsAt: start, endsAt: new Date(start.getTime() + 3_600_000) })
      .returning();
    const set = (meet: string | null) => updateSessionHub(t.db, staff, event.id, s.id, { meet, recordingUrl: null, live: "auto" });
    // Off the event link onto its own: a change.
    expect((await set("https://meet.google.com/own-link-bbb")).notified).toBe(true);
    // Back to the event link: a change.
    expect((await set(null)).notified).toBe(true);
    // Its own link set to the same address as the event's: no change.
    expect((await set("https://meet.google.com/evt-link-aaa")).notified).toBe(false);
    const notes = await t.db.query.announcements.findMany({ where: (a, { eq: e }) => e(a.eventId, event.id) });
    expect(notes).toHaveLength(2);
  });

  it("does not alert for a first link when there was none", async () => {
    const event = await createEvent(t.db);
    const [staff] = await createUsers(t.db, 1);
    const start = new Date(Date.now() + 2 * 3_600_000);
    const [s] = await t.db
      .insert(eventSessions)
      .values({ eventId: event.id, title: "Tonight", startsAt: start, endsAt: new Date(start.getTime() + 3_600_000) })
      .returning();
    const res = await updateSessionHub(t.db, staff, event.id, s.id, { meet: "https://meet.google.com/new-link-ccc", recordingUrl: null, live: "auto" });
    expect(res.notified).toBe(false);
  });
});
