/** Event times as people read them: in the event's own zone, short enough for one line. */
import { describe, expect, it } from "vitest";
import { formatEventDate } from "@gdg/core/lib/format";

const ist = (s: string) => new Date(`${s}+05:30`);

describe("formatEventDate", () => {
  it("keeps the weekday and one time range for a same-day event", () => {
    expect(formatEventDate(ist("2027-01-03T20:00:00"), ist("2027-01-03T21:00:00"))).toBe("Sun, 3 Jan, 2027 · 20:00–21:00 IST");
  });

  it("writes a multi-day range with the year once", () => {
    expect(formatEventDate(ist("2026-12-22T18:00:00"), ist("2026-12-29T21:00:00"))).toBe("22 Dec, 18:00 → 29 Dec 2026, 21:00 IST");
  });

  it("writes both years when the event crosses into a new year", () => {
    expect(formatEventDate(ist("2026-12-31T18:00:00"), ist("2027-01-02T12:00:00"))).toBe("31 Dec 2026, 18:00 → 2 Jan 2027, 12:00 IST");
  });

  it("names a zone other than IST", () => {
    expect(formatEventDate(new Date("2027-01-03T10:00:00Z"), new Date("2027-01-04T12:00:00Z"), "UTC")).toBe("3 Jan, 10:00 → 4 Jan 2027, 12:00 UTC");
  });
});
