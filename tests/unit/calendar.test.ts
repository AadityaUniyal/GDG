import { describe, expect, it } from "vitest";
import { icsFile } from "@/apps/web/lib/calendar";

const event = {
  title: "Intro to Flutter; hands-on, with snacks",
  summary: "Bring a laptop.\nFlutter installed.",
  slug: "intro-to-flutter",
  startsAt: new Date("2026-12-24T04:30:00Z"),
  endsAt: new Date("2026-12-24T07:30:00Z"),
  isOnline: false,
  venue: "CSIT Block, Lab 3",
  status: "published",
};
const now = new Date("2026-12-16T10:00:00Z");

describe("icsFile", () => {
  const ics = icsFile(event, now);
  const unfolded = ics.replace(/\r\n /g, "");

  it("uses CRLF line endings and the required calendar and event fields", () => {
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/\n/);
    for (const line of ["BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", "END:VEVENT", "END:VCALENDAR"]) {
      expect(unfolded).toContain(`${line}\r\n`);
    }
    expect(unfolded).toMatch(/\r\nPRODID:/);
    expect(unfolded).toMatch(/\r\nUID:intro-to-flutter@/);
  });

  it("writes times in UTC", () => {
    expect(unfolded).toContain("DTSTAMP:20261216T100000Z");
    expect(unfolded).toContain("DTSTART:20261224T043000Z");
    expect(unfolded).toContain("DTEND:20261224T073000Z");
  });

  it("escapes text values", () => {
    expect(unfolded).toContain("SUMMARY:Intro to Flutter\\; hands-on\\, with snacks");
    expect(unfolded).toContain("DESCRIPTION:Bring a laptop.\\nFlutter installed.\\n\\nDetails and registration:");
    expect(unfolded).toContain("LOCATION:CSIT Block\\, Lab 3");
  });

  it("folds long lines at 75 octets without splitting characters", () => {
    const long = icsFile({ ...event, summary: "Ünïcödé ".repeat(40) }, now);
    for (const line of long.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(long.replace(/\r\n /g, "")).toContain("Ünïcödé Ünïcödé");
  });

  it("marks cancelled events", () => {
    expect(icsFile({ ...event, status: "cancelled" }, now)).toContain("STATUS:CANCELLED");
  });
});
