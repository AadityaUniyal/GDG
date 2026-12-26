/**
 * "Verify your GDG Pass" on the way into an online session, the host's verified list, and who earns a certificate
 * (door check-in, or for online events every session and every scheduled task).
 */
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { challenges, DEFAULT_EVENT_FEATURES, eventSessions, pointsLedger, registrations, sessionAttendance, submissions } from "@gdg/core/db/schema";
import { markAttendance } from "@gdg/core/modules/hub/attendance";
import { getPassCheck, listVerifiedForSession, PassCheckError, passTail, verifyPassAndJoin } from "@gdg/core/modules/hub/verify";
import { issueForEvent } from "@gdg/core/modules/certificates/commands";
import { listEventCertificateRows } from "@gdg/core/modules/certificates/queries";
import { FeedbackError, feedbackStatus, pendingFeedback, submitFeedback } from "@gdg/core/modules/engagement/feedback";
import { listMyRegistrations } from "@gdg/core/modules/registrations/queries";
import { createEvent, createTestDb, createUsers, type TestDb } from "../helpers/test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => {
  await t?.close();
});

let n = 0;
const register = (eventId: string, userId: string, status: "confirmed" | "waitlisted" = "confirmed", extra: Partial<typeof registrations.$inferInsert> = {}) =>
  t.db
    .insert(registrations)
    .values({ eventId, userId, status, ticketCode: `PASSTEST${Date.now()}${n++}ABCXYZ`, ...extra })
    .returning()
    .then((r) => r[0]);

const START = new Date(Date.UTC(2027, 0, 3, 14, 30));
const addSession = (eventId: string, startsAt = START, meetUrl: string | null = "https://meet.google.com/abc-defg-hij") =>
  t.db
    .insert(eventSessions)
    .values({ eventId, title: "Discover", startsAt, endsAt: new Date(startsAt.getTime() + 90 * 60_000), meetUrl })
    .returning()
    .then((r) => r[0]);

describe("verify your GDG Pass", () => {
  it("lets a confirmed pass in only while the call is open, records the join once and keeps the first time", async () => {
    const event = await createEvent(t.db, { isOnline: true, features: { ...DEFAULT_EVENT_FEATURES, hub: true, attendancePoints: 5 } });
    const [me, waiting, outsider] = await createUsers(t.db, 3);
    const reg = await register(event.id, me);
    await register(event.id, waiting, "waitlisted");
    const s = await addSession(event.id);
    const early = new Date(START.getTime() - 20 * 60_000);
    const joinable = new Date(START.getTime() - 10 * 60_000);
    const later = new Date(START.getTime() + 30 * 60_000);

    await expect(verifyPassAndJoin(t.db, me, s.id, early)).rejects.toBeInstanceOf(PassCheckError);
    await expect(verifyPassAndJoin(t.db, waiting, s.id, joinable)).rejects.toBeInstanceOf(PassCheckError);
    await expect(verifyPassAndJoin(t.db, outsider, s.id, joinable)).rejects.toBeInstanceOf(PassCheckError);
    expect((await getPassCheck(t.db, outsider, s.id, joinable))?.blocked).toBe("no_pass");
    expect((await getPassCheck(t.db, me, s.id, early))?.blocked).toBe("not_open");

    expect(await verifyPassAndJoin(t.db, me, s.id, joinable)).toBe("https://meet.google.com/abc-defg-hij");
    expect(await verifyPassAndJoin(t.db, me, s.id, later)).toBe("https://meet.google.com/abc-defg-hij");
    const rows = await t.db.select().from(sessionAttendance).where(eq(sessionAttendance.sessionId, s.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ registrationId: reg.id, by: "self" });
    expect(rows[0].verifiedAt?.getTime()).toBe(joinable.getTime());
    // Attendance points once, however many times they rejoin.
    expect(await t.db.select().from(pointsLedger).where(eq(pointsLedger.eventId, event.id))).toHaveLength(1);

    const check = await getPassCheck(t.db, me, s.id, later);
    expect(check?.blocked).toBeNull();
    expect(check?.pass?.tail).toBe(passTail(reg.ticketCode));
    expect(check?.verifiedAt?.getTime()).toBe(joinable.getTime());
    expect(await listVerifiedForSession(t.db, s.id)).toEqual([expect.objectContaining({ tail: passTail(reg.ticketCode), verifiedAt: joinable })]);
  });

  it("refuses an ended session or one with no link, and verifies an earlier unverified mark", async () => {
    const event = await createEvent(t.db, { isOnline: true });
    const [me] = await createUsers(t.db, 1);
    await register(event.id, me);
    const noLink = await addSession(event.id, START, null);
    await expect(verifyPassAndJoin(t.db, me, noLink.id, new Date(START.getTime() + 60_000))).rejects.toThrow("meeting link");
    await expect(verifyPassAndJoin(t.db, me, noLink.id, new Date(START.getTime() + 3 * 3_600_000))).rejects.toThrow("ended");

    const s = await addSession(event.id, new Date(START.getTime() + 86_400_000));
    const during = new Date(s.startsAt.getTime() + 60_000);
    await markAttendance(t.db, me, s.id, during);
    expect(await listVerifiedForSession(t.db, s.id)).toHaveLength(0);
    await verifyPassAndJoin(t.db, me, s.id, during);
    expect(await listVerifiedForSession(t.db, s.id)).toHaveLength(1);
  });

  it("shows the pass tail as two groups of three", () => {
    expect(passTail("abcdefghijklmnopqrstuvwxyz")).toBe("UVW-XYZ");
  });
});

describe("who earns a certificate", () => {
  it("online: every session and every scheduled task accepted; drafts don't count", async () => {
    const event = await createEvent(t.db, { isOnline: true, startsAt: new Date(Date.now() - 10 * 86_400_000), endsAt: new Date(Date.now() - 86_400_000) });
    const [all, missedSession, taskPending, lead, unverified] = await createUsers(t.db, 5);
    const regs = await Promise.all([register(event.id, all), register(event.id, missedSession), register(event.id, taskPending), register(event.id, unverified)]);
    const s1 = await addSession(event.id);
    const s2 = await addSession(event.id, new Date(START.getTime() + 86_400_000));
    const [task] = await t.db.insert(challenges).values({ eventId: event.id, title: "Assignment", points: 50, opensAt: START }).returning();
    await t.db.insert(challenges).values({ eventId: event.id, title: "Draft", points: 50 });

    // Verified joins and the team's marks count; a bare self-mark (no pass check) doesn't.
    const v = new Date();
    await t.db.insert(sessionAttendance).values([
      { sessionId: s1.id, registrationId: regs[0].id, verifiedAt: v },
      { sessionId: s2.id, registrationId: regs[0].id, by: "organiser" },
      { sessionId: s1.id, registrationId: regs[1].id, verifiedAt: v },
      { sessionId: s1.id, registrationId: regs[2].id, verifiedAt: v },
      { sessionId: s2.id, registrationId: regs[2].id, verifiedAt: v },
      { sessionId: s1.id, registrationId: regs[3].id, verifiedAt: v },
      { sessionId: s2.id, registrationId: regs[3].id },
    ]);
    const url = "https://github.com/example/repo/pull/1";
    await t.db.insert(submissions).values([
      { challengeId: task.id, userId: all, url, status: "accepted", awarded: 50 },
      { challengeId: task.id, userId: missedSession, url, status: "accepted", awarded: 50 },
      { challengeId: task.id, userId: taskPending, url, status: "pending" },
      { challengeId: task.id, userId: unverified, url, status: "accepted", awarded: 50 },
    ]);

    const earned = await listEventCertificateRows(t.db, event.id);
    expect(earned.map((r) => r.registrationId)).toEqual([regs[0].id]);
    expect(await issueForEvent(t.db, lead, event.id)).toBe(1);
  });

  it("in person: a door check-in, as before", async () => {
    const event = await createEvent(t.db, { isOnline: false });
    const [came, stayedHome] = await createUsers(t.db, 2);
    const reg = await register(event.id, came, "confirmed", { checkedInAt: new Date() });
    await register(event.id, stayedHome);
    expect((await listEventCertificateRows(t.db, event.id)).map((r) => r.registrationId)).toEqual([reg.id]);
  });
});

describe("attended, online", () => {
  it("a verified join counts as attending: GDG Pass says so and feedback opens; no join, no feedback", async () => {
    const now = new Date();
    const event = await createEvent(t.db, { isOnline: true, startsAt: new Date(now.getTime() - 3 * 86_400_000), endsAt: new Date(now.getTime() - 86_400_000) });
    const [joined, absent] = await createUsers(t.db, 2);
    const [a, b] = await Promise.all([register(event.id, joined), register(event.id, absent)]);
    const s1 = await addSession(event.id, new Date(now.getTime() - 2 * 86_400_000));
    await t.db.insert(sessionAttendance).values({ sessionId: s1.id, registrationId: a.id, verifiedAt: now });

    expect((await listMyRegistrations(t.db, joined)).find((r) => r.id === a.id)?.attended).toBe(true);
    expect((await listMyRegistrations(t.db, absent)).find((r) => r.id === b.id)?.attended).toBe(false);
    expect((await pendingFeedback(t.db, joined, now)).map((p) => p.registrationId)).toContain(a.id);
    expect(await feedbackStatus(t.db, a.id, joined, now)).toBe("open");
    expect(await submitFeedback(t.db, joined, a.id, { rating: 5, wouldReturn: true, comment: null }, now)).toEqual({ created: true });

    expect(await feedbackStatus(t.db, b.id, absent, now)).toBe("not_yet");
    await expect(submitFeedback(t.db, absent, b.id, { rating: 4, wouldReturn: true, comment: null }, now)).rejects.toThrow(FeedbackError);
  });
});
