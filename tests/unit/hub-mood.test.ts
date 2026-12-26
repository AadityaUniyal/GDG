import { describe, expect, it } from "vitest";
import { forkyMood, type MoodSignals } from "@gdg/core/modules/hub/mood";

// 3 Jan 2027, 2 pm IST: inside the event, daytime.
const now = new Date("2027-01-03T08:30:00Z");
const base: MoodSignals = {
  now,
  event: { startsAt: new Date("2027-01-03T03:30:00Z"), endsAt: new Date("2027-01-10T15:30:00Z") },
  tasks: [],
  sessionLive: false,
  climbed: 0,
  latestPoints: null,
  dayMood: "typing",
};
const inHours = (h: number) => new Date(now.getTime() + h * 3_600_000);

describe("forkyMood (board 02 priority)", () => {
  it("falls back to the organiser's day world, then happy", () => {
    expect(forkyMood(base).mood).toBe("typing");
    expect(forkyMood({ ...base, dayMood: null }).mood).toBe("happy");
  });

  it("puts a change request above everything", () => {
    const s = forkyMood({
      ...base,
      sessionLive: true,
      climbed: 2,
      tasks: [
        { dueAt: inHours(2), status: null },
        { dueAt: null, status: "changes_requested" },
      ],
    });
    expect(s.mood).toBe("ci-failed");
    expect(s.momentKey).toBe("ci-failed");
  });

  it("is stuck only when a task is due within a day and nothing was sent", () => {
    expect(forkyMood({ ...base, tasks: [{ dueAt: inHours(5), status: null }] }).mood).toBe("stuck");
    expect(forkyMood({ ...base, tasks: [{ dueAt: inHours(30), status: null }] }).mood).toBe("typing");
    expect(forkyMood({ ...base, tasks: [{ dueAt: inHours(5), status: "pending" }] }).mood).toBe("pr-opened");
  });

  it("listens during a live session, above a pending review", () => {
    expect(forkyMood({ ...base, sessionLive: true, tasks: [{ dueAt: null, status: "pending" }] }).mood).toBe("listening");
  });

  it("celebrates points from the last day once per points row", () => {
    const s = forkyMood({ ...base, climbed: 1, latestPoints: { id: "p1", delta: 10, createdAt: inHours(-3) } });
    expect(s).toMatchObject({ mood: "celebrate", momentKey: "points-p1" });
    expect(forkyMood({ ...base, latestPoints: { id: "p1", delta: 10, createdAt: inHours(-30) } }).mood).toBe("typing");
    expect(forkyMood({ ...base, latestPoints: { id: "p2", delta: -5, createdAt: inHours(-1) } }).mood).toBe("typing");
  });

  it("climbs when moved up the board", () => {
    expect(forkyMood({ ...base, climbed: 3 }).mood).toBe("climbing");
    expect(forkyMood({ ...base, climbed: null }).mood).toBe("typing");
  });

  it("sleeps before the event and late at night in India", () => {
    expect(forkyMood({ ...base, now: new Date("2027-01-02T08:30:00Z") }).mood).toBe("sleepy");
    // 11:30 pm IST
    expect(forkyMood({ ...base, now: new Date("2027-01-03T18:00:00Z") }).mood).toBe("sleepy");
    // A live session wakes Forky up even at night.
    expect(forkyMood({ ...base, now: new Date("2027-01-03T18:00:00Z"), sessionLive: true }).mood).toBe("listening");
  });
});
