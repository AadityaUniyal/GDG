import { describe, expect, it } from "vitest";
import { untilLabel } from "@/apps/web/components/events/countdown";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const start = Date.parse("2026-12-24T04:30:00Z");
const end = start + 3 * HOUR;

describe("untilLabel", () => {
  it.each([
    [start - 5 * DAY - HOUR, "Starts in 5 days"],
    [start - DAY - 3 * HOUR, "Starts in 1 day 3h"],
    [start - DAY, "Starts in 1 day"],
    [start - 2 * HOUR - 20 * MIN, "Starts in 2h 20m"],
    [start - HOUR, "Starts in 1h"],
    [start - 12 * MIN, "Starts in 12 min"],
    [start - 10_000, "Starts in 1 min"],
    [start, "Happening now"],
    [end - 1, "Happening now"],
  ])("at %i says %s", (now, label) => {
    expect(untilLabel(start, end, now)).toBe(label);
  });

  it("disappears once the event has ended", () => {
    expect(untilLabel(start, end, end)).toBeNull();
  });
});
