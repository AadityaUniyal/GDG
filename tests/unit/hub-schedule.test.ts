import { describe, expect, it } from "vitest";
import { canMarkAttendance, eventDayNumber, featuredSession, istDate, pickBanner, sessionState } from "@gdg/core/modules/hub/schedule";

// ZERO2PR runs 3–10 Jan in India. 18:30 UTC is midnight IST.
const event = { startsAt: new Date("2027-01-03T12:30:00Z"), endsAt: new Date("2027-01-10T15:30:00Z") };
const rows = [
  { slot: "before" as const, day: null, name: "before" },
  { slot: "day" as const, day: "2027-01-03", name: "d1" },
  { slot: "day" as const, day: "2027-01-05", name: "d3" },
  { slot: "after" as const, day: null, name: "after" },
];

describe("istDate", () => {
  it("switches at midnight India time, not UTC", () => {
    expect(istDate(new Date("2027-01-03T18:29:59Z"))).toBe("2027-01-03");
    expect(istDate(new Date("2027-01-03T18:30:00Z"))).toBe("2027-01-04");
  });
});

describe("pickBanner", () => {
  it("shows the before banner until the first day", () => {
    expect(pickBanner(rows, event, new Date("2027-01-02T18:29:00Z"))?.name).toBe("before");
  });
  it("shows today's banner from 00:00 IST on the first day", () => {
    expect(pickBanner(rows, event, new Date("2027-01-02T18:30:00Z"))?.name).toBe("d1");
  });
  it("carries the latest earlier day forward when a day has no banner", () => {
    expect(pickBanner(rows, event, new Date("2027-01-04T06:00:00Z"))?.name).toBe("d1");
    expect(pickBanner(rows, event, new Date("2027-01-07T06:00:00Z"))?.name).toBe("d3");
  });
  it("shows the after banner once the last day is over", () => {
    expect(pickBanner(rows, event, new Date("2027-01-10T18:30:00Z"))?.name).toBe("after");
  });
  it("falls back sensibly when before/after banners are missing", () => {
    const daysOnly = rows.filter((r) => r.slot === "day");
    expect(pickBanner(daysOnly, event, new Date("2026-12-30T00:00:00Z"))?.name).toBe("d1");
    expect(pickBanner(daysOnly, event, new Date("2027-01-12T00:00:00Z"))?.name).toBe("d3");
    expect(pickBanner([], event, new Date())).toBeNull();
  });
});

describe("eventDayNumber", () => {
  it("counts IST days inside the event", () => {
    expect(eventDayNumber(event, new Date("2027-01-02T18:30:00Z"))).toEqual({ day: 1, of: 8 });
    expect(eventDayNumber(event, new Date("2027-01-10T10:00:00Z"))).toEqual({ day: 8, of: 8 });
    expect(eventDayNumber(event, new Date("2027-01-02T18:29:00Z"))).toBeNull();
  });
});

describe("sessionState", () => {
  const s = { startsAt: new Date("2027-01-03T14:30:00Z"), endsAt: new Date("2027-01-03T16:00:00Z"), liveOverride: null };
  it("follows the clock", () => {
    expect(sessionState(s, new Date("2027-01-03T14:14:00Z"))).toBe("upcoming");
    expect(sessionState(s, new Date("2027-01-03T14:15:00Z"))).toBe("joinable");
    expect(sessionState(s, new Date("2027-01-03T14:30:00Z"))).toBe("live");
    expect(sessionState(s, new Date("2027-01-03T16:00:00Z"))).toBe("ended");
  });
  it("lets the organiser override", () => {
    expect(sessionState({ ...s, liveOverride: true }, new Date("2027-01-03T13:00:00Z"))).toBe("live");
    expect(sessionState({ ...s, liveOverride: false }, new Date("2027-01-03T15:00:00Z"))).toBe("ended");
  });
  it("keeps attendance open 30 minutes after the end", () => {
    expect(canMarkAttendance(s, new Date("2027-01-03T14:29:00Z"))).toBe(false);
    expect(canMarkAttendance(s, new Date("2027-01-03T16:29:00Z"))).toBe(true);
    expect(canMarkAttendance(s, new Date("2027-01-03T16:30:00Z"))).toBe(false);
  });
});

describe("featuredSession", () => {
  const mk = (h: number) => ({ startsAt: new Date(Date.UTC(2027, 0, 3, h)), endsAt: new Date(Date.UTC(2027, 0, 3, h + 1)), liveOverride: null, h });
  const list = [mk(16), mk(10), mk(13)];
  it("prefers the live session, then the next, then the last", () => {
    expect(featuredSession(list, new Date(Date.UTC(2027, 0, 3, 13, 30)))?.h).toBe(13);
    expect(featuredSession(list, new Date(Date.UTC(2027, 0, 3, 11, 30)))?.h).toBe(13);
    expect(featuredSession(list, new Date(Date.UTC(2027, 0, 3, 20)))?.h).toBe(16);
  });
});
