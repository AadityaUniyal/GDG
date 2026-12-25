import { describe, expect, it } from "vitest";
import { registrationState, seatsLeft } from "@gdg/core/modules/events/policies";
import { academicTerm } from "@gdg/core/modules/members/terms";

const now = new Date("2027-01-10T12:00:00Z");
const base = {
  status: "registration_open" as const,
  endsAt: new Date("2027-01-20T12:00:00Z"),
  registrationOpensAt: null,
  registrationClosesAt: null,
};

describe("registrationState", () => {
  it("is open for registration_open with no window", () => {
    expect(registrationState(base, now)).toBe("open");
  });
  it("hides drafts and respects cancellation", () => {
    expect(registrationState({ ...base, status: "draft" }, now)).toBe("not_published");
    expect(registrationState({ ...base, status: "cancelled" }, now)).toBe("cancelled");
  });
  it("opens a published event automatically at the opening time", () => {
    const e = { ...base, status: "published" as const, registrationOpensAt: new Date("2027-01-10T12:30:00Z") };
    expect(registrationState(e, now)).toBe("not_open_yet");
    expect(registrationState(e, new Date("2027-01-10T12:30:00Z"))).toBe("open");
  });
  it("keeps a published event without an opening time closed", () => {
    expect(registrationState({ ...base, status: "published" }, now)).toBe("not_open_yet");
  });
  it("says closed, not opens soon, once an event starts without registration having opened", () => {
    const started = { ...base, status: "published" as const, startsAt: new Date("2027-01-10T11:00:00Z") };
    expect(registrationState(started, now)).toBe("closed");
    expect(registrationState({ ...started, startsAt: new Date("2027-01-10T13:00:00Z") }, now)).toBe("not_open_yet");
    // Open registration stays open during a multi-day online event.
    expect(registrationState({ ...started, status: "registration_open" as const }, now)).toBe("open");
  });
  it("closes at the closing time and when the event ends", () => {
    expect(registrationState({ ...base, registrationClosesAt: now }, now)).toBe("closed");
    expect(registrationState(base, base.endsAt)).toBe("ended");
    expect(registrationState({ ...base, status: "registration_closed" }, now)).toBe("closed");
  });
});

describe("seatsLeft", () => {
  it("handles unlimited, normal and (defensively) oversold counts", () => {
    expect(seatsLeft(null, 10)).toBeNull();
    expect(seatsLeft(50, 10)).toBe(40);
    expect(seatsLeft(50, 55)).toBe(0);
  });
});

describe("academicTerm", () => {
  it("rolls over in July", () => {
    expect(academicTerm(new Date("2026-06-30T00:00:00Z"))).toBe("2025-26");
    expect(academicTerm(new Date("2026-07-01T00:00:00Z"))).toBe("2026-27");
    expect(academicTerm(new Date("2099-12-01T00:00:00Z"))).toBe("2099-00");
  });
});
