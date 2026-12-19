import { describe, expect, it } from "vitest";
import { computeBadges, computeStreak, computeXp, levelFor, monthKey, showUpRate, type Attendance, type History } from "@gdg/core/modules/progress/rules";
import { fillDays, fillWeeks, pctChange, weekStart } from "@gdg/core/modules/analytics/series";
import { profileCompleteness, profileSchema } from "@gdg/core/modules/members/profile";

const at = (iso: string, kind: Attendance["kind"] = "workshop", daysAhead = 1): Attendance => {
  const startsAt = new Date(iso);
  return { kind, startsAt, endsAt: new Date(startsAt.getTime() + 2 * 3_600_000), registeredAt: new Date(startsAt.getTime() - daysAhead * 86_400_000) };
};
const history = (attended: Attendance[], extra: Partial<History> = {}): History => ({ attended, certificates: [], confirmed: attended.length, ...extra });

describe("monthKey", () => {
  it("uses IST, so 31 Dec 20:00 UTC is already January", () => {
    expect(monthKey(new Date("2026-12-31T20:00:00Z"))).toBe("2027-01");
    expect(monthKey(new Date("2026-12-31T18:00:00Z"))).toBe("2026-12");
  });
});

describe("computeStreak", () => {
  const now = new Date("2026-12-13T10:00:00Z");

  it("counts consecutive months back from this month", () => {
    const s = computeStreak([at("2026-10-05T10:00:00Z"), at("2026-11-05T10:00:00Z"), at("2026-12-02T10:00:00Z")], now);
    expect(s.current).toBe(3);
    expect(s.best).toBe(3);
  });

  it("doesn't break the streak just because this month has no event yet", () => {
    const s = computeStreak([at("2026-10-05T10:00:00Z"), at("2026-11-05T10:00:00Z")], now);
    expect(s.current).toBe(2);
  });

  it("resets after a gap but remembers the best run, across a year boundary", () => {
    const s = computeStreak(
      [at("2025-11-05T10:00:00Z"), at("2025-12-05T10:00:00Z"), at("2026-01-05T10:00:00Z"), at("2026-12-01T10:00:00Z")],
      now,
    );
    expect(s.current).toBe(1);
    expect(s.best).toBe(3);
  });

  it("is zero with no attendance", () => {
    expect(computeStreak([], now)).toMatchObject({ current: 0, best: 0 });
  });
});

describe("XP and levels", () => {
  it("rewards check-ins, hackathons and certificates", () => {
    const h = history([at("2026-01-01T10:00:00Z"), at("2026-02-01T10:00:00Z", "hackathon")], { certificates: ["winner"] });
    expect(computeXp(h)).toBe(50 + 50 + 100 + 200);
  });

  it("maps XP to a level with progress to the next", () => {
    expect(levelFor(0)).toMatchObject({ level: 1, name: "Hello World", toNext: 100, progress: 0 });
    expect(levelFor(150)).toMatchObject({ level: 2, toNext: 150, progress: 0.25 });
    const max = levelFor(99_999);
    expect(max.nextName).toBeNull();
    expect(max.progress).toBe(1);
  });
});

describe("computeBadges", () => {
  const now = new Date("2026-12-13T10:00:00Z");
  const byId = (h: History) => Object.fromEntries(computeBadges(h, now).map((b) => [b.id, b]));

  it("starts with nothing earned", () => {
    expect(computeBadges(history([]), now).every((b) => !b.earned && b.progress === 0)).toBe(true);
  });

  it("earns kind-specific and count badges and caps progress", () => {
    const b = byId(history([at("2026-10-01T10:00:00Z"), at("2026-11-01T10:00:00Z"), at("2026-12-01T10:00:00Z"), at("2026-12-05T10:00:00Z", "hackathon")]));
    expect(b["first-commit"].earned).toBe(true);
    expect(b["workshop-wizard"]).toMatchObject({ earned: true, progressLabel: "3 / 3 workshops" });
    expect(b.hacker.earned).toBe(true);
    expect(b.regular).toMatchObject({ earned: false, progress: 0.8 });
    expect(b["on-fire"].earned).toBe(true);
  });

  it("only counts early registrations made 7+ days ahead", () => {
    const b = byId(history([at("2026-01-01T10:00:00Z", "talk", 7), at("2026-02-01T10:00:00Z", "talk", 6), at("2026-03-01T10:00:00Z", "talk", 10)]));
    expect(b["early-bird"].progressLabel).toBe("2 / 3 early sign-ups");
  });

  it("earns certificate badges", () => {
    const b = byId(history([], { certificates: ["speaker", "volunteer"] }));
    expect(b["mic-drop"].earned).toBe(true);
    expect(b["helping-hand"].earned).toBe(true);
    expect(b.champion.earned).toBe(false);
  });
});

describe("showUpRate", () => {
  it("is null with no confirmed tickets and a whole percentage otherwise", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    expect(showUpRate(history([], { confirmed: 0 }), now)).toBeNull();
    expect(showUpRate(history([at("2026-01-01T10:00:00Z")], { confirmed: 3 }), now)).toBe(33);
  });

  it("ignores check-ins at events still running and never exceeds 100%", () => {
    // `confirmed` only counts ended events, so a check-in at a running event must not count either.
    const now = new Date("2026-06-01T11:00:00Z");
    const ended = at("2026-05-01T10:00:00Z");
    const running = at("2026-06-01T10:00:00Z"); // 10:00–12:00, so still on at 11:00
    expect(showUpRate(history([ended, running], { confirmed: 1 }), now)).toBe(100);
    expect(showUpRate(history([ended, running], { confirmed: 2 }), now)).toBe(50);
    expect(showUpRate(history([ended, at("2026-05-02T10:00:00Z")], { confirmed: 1 }), now)).toBe(100);
  });
});

describe("chart series", () => {
  it("finds the IST Monday", () => {
    // Sunday 23:00 IST is still the previous week; Monday 00:30 IST is the new one.
    expect(weekStart(new Date("2026-12-13T17:30:00Z"))).toBe("2026-12-07");
    expect(weekStart(new Date("2026-12-13T19:00:00Z"))).toBe("2026-12-14");
  });

  it("fills missing weeks with zero, oldest first", () => {
    const s = fillWeeks([{ key: "2026-12-07", value: 4 }], new Date("2026-12-13T10:00:00Z"), 3);
    expect(s).toEqual([
      { week: "2026-11-23", value: 0 },
      { week: "2026-11-30", value: 0 },
      { week: "2026-12-07", value: 4 },
    ]);
  });

  it("lists the last N IST days", () => {
    expect(fillDays(new Date("2026-12-13T20:00:00Z"), 2)).toEqual(["2026-12-13", "2026-12-14"]);
  });

  it("computes percent change only with a baseline", () => {
    expect(pctChange(15, 10)).toBe(50);
    expect(pctChange(5, 0)).toBeNull();
    expect(pctChange(62, 1)).toBeNull(); // tiny baseline: noise, not a trend
    expect(pctChange(3, 2, 1)).toBe(50);
  });
});

describe("profileSchema", () => {
  const base = { handle: "", program: "", gradYear: "", bio: "", githubUrl: "", linkedinUrl: "", websiteUrl: "", isPublic: false };

  it("turns blanks into nulls", () => {
    const r = profileSchema.parse(base);
    expect(r).toMatchObject({ handle: null, gradYear: null, githubUrl: null });
  });

  it("normalises handles and rejects bad ones", () => {
    expect(profileSchema.parse({ ...base, handle: "  Byte-Fan " }).handle).toBe("byte-fan");
    expect(profileSchema.safeParse({ ...base, handle: "-nope" }).success).toBe(false);
  });

  it("only accepts https links on the right host", () => {
    expect(profileSchema.safeParse({ ...base, githubUrl: "https://github.com/someone" }).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, githubUrl: "https://evil.example/github.com" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, githubUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, websiteUrl: "not a url" }).success).toBe(false);
  });

  it("scores completeness and suggests the next step", () => {
    expect(profileCompleteness(null)).toEqual({ percent: 0, next: "Pick a handle" });
    expect(profileCompleteness({ handle: "a1", program: "B.Tech CSE" }).next).toBe("Add your graduation year");
  });
});
