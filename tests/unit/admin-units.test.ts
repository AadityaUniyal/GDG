import { describe, expect, it } from "vitest";
import { roleEnum } from "@gdg/core/db/schema";
import { can, grantableRoles } from "@gdg/core/lib/auth/permissions";
import { ROLE_INFO, ROLE_ORDER } from "@gdg/core/lib/auth/role-info";
import { consoleMailer, mailerFromEnv } from "@gdg/core/lib/mail";
import { fromZonedInput, toZonedInput } from "@gdg/core/lib/time";
import { eventInputSchema, publishChecklist, publishReminders, registrationFormSchema } from "@gdg/core/modules/events/admin-schema";
import { backoffMs } from "@gdg/core/modules/notifications/outbox-worker";
import { renderEmail } from "@gdg/core/modules/notifications/templates";
import { toCsv } from "@gdg/core/modules/registrations/admin-queries";
import { normaliseTicketCode } from "@gdg/core/modules/registrations/checkin";

describe("permissions", () => {
  it("members get nothing; volunteers only check in", () => {
    expect(can(["member"], "admin:access")).toBe(false);
    expect(can(["member", "volunteer"], "checkin")).toBe(true);
    expect(can(["member", "volunteer"], "events:manage")).toBe(false);
    expect(can(["member", "volunteer"], "registrations:read")).toBe(false);
  });
  it("core edits events but can't export or manage roles", () => {
    expect(can(["core"], "events:manage")).toBe(true);
    expect(can(["core"], "registrations:export")).toBe(false);
    expect(can(["core"], "roles:manage")).toBe(false);
  });
  it("faculty is read-only oversight", () => {
    expect(can(["faculty"], "registrations:export")).toBe(true);
    expect(can(["faculty"], "audit:read")).toBe(true);
    expect(can(["faculty"], "events:manage")).toBe(false);
    expect(can(["faculty"], "checkin")).toBe(false);
  });
  it("only admins can create admins", () => {
    expect(grantableRoles(["lead"])).not.toContain("admin");
    expect(grantableRoles(["admin"])).toContain("admin");
    expect(grantableRoles(["core"])).toEqual([]);
  });
  it("event heads run events end to end without chapter-level powers", () => {
    for (const p of ["admin:access", "events:manage", "registrations:manage", "registrations:export", "checkin", "announcements:manage", "certificates:manage", "tasks:manage", "analytics:read"] as const) {
      expect(can(["event_head"], p)).toBe(true);
    }
    for (const p of ["roles:manage", "audit:read", "buddy:manage"] as const) expect(can(["event_head"], p)).toBe(false);
    expect(grantableRoles(["event_head"])).toEqual([]);
  });
  it("leads and admins can hand out (and take back) event head", () => {
    expect(grantableRoles(["lead"])).toContain("event_head");
    expect(grantableRoles(["admin"])).toContain("event_head");
  });
  it("every role has a label and a caption, and the order lists each grantable role once", () => {
    for (const r of roleEnum.enumValues) {
      expect(ROLE_INFO[r].label.length).toBeGreaterThan(0);
      expect(ROLE_INFO[r].caption.length).toBeGreaterThan(20);
    }
    expect([...ROLE_ORDER].sort()).toEqual([...grantableRoles(["admin"])].sort());
  });
});

describe("time-zone inputs", () => {
  it("reads datetime-local as IST, whatever the machine's zone", () => {
    expect(fromZonedInput("2027-01-18T10:00")?.toISOString()).toBe("2027-01-18T04:30:00.000Z");
    expect(toZonedInput(new Date("2027-01-18T04:30:00Z"))).toBe("2027-01-18T10:00");
  });
  it("round-trips across midnight", () => {
    const d = fromZonedInput("2027-03-01T02:15")!;
    expect(d.toISOString()).toBe("2027-02-28T20:45:00.000Z");
    expect(toZonedInput(d)).toBe("2027-03-01T02:15");
  });
  it("rejects junk", () => {
    expect(fromZonedInput("")).toBeNull();
    expect(fromZonedInput("tomorrow")).toBeNull();
  });
});

const validEvent = {
  title: "Intro to Flutter",
  slug: "intro-to-flutter",
  summary: "Build your first Flutter app in two hours.",
  bodyMd: "",
  kind: "workshop",
  startsAt: new Date("2027-01-18T04:30:00Z"),
  endsAt: new Date("2027-01-18T07:30:00Z"),
  venue: "CSIT Lab 3",
  isOnline: false,
  meetingUrl: "",
  externalUrl: "",
  capacity: 60,
  waitlistEnabled: true,
  registrationOpensAt: null,
  registrationClosesAt: null,
  theme: { colour: "green", banner: "upcoming", emoji: "", bannerImageUrl: "" },
  features: {
    challenges: true,
    leaderboard: true,
    leaderboardVisibility: "public",
    leaderboardFrozen: false,
    announcements: true,
    agenda: false,
    resources: true,
  },
};

describe("event input validation", () => {
  it("accepts a valid event and normalises empty strings to null", () => {
    const r = eventInputSchema.parse(validEvent);
    expect(r.meetingUrl).toBeNull();
    expect(r.externalUrl).toBeNull();
  });
  it("rejects end before start, bad slugs, missing venue and javascript: links", () => {
    const bad = eventInputSchema.safeParse({
      ...validEvent,
      slug: "Bad Slug!",
      endsAt: validEvent.startsAt,
      venue: "",
      externalUrl: "javascript:alert(1)",
    });
    expect(bad.success).toBe(false);
    const paths = bad.error!.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["slug", "endsAt", "venue", "externalUrl"]));
  });
  it("registration can't close after the event ends", () => {
    const r = eventInputSchema.safeParse({ ...validEvent, registrationClosesAt: new Date("2027-01-19T00:00:00Z") });
    expect(r.success).toBe(false);
  });
  it("registration can't open after the event ends, and links must be https", () => {
    expect(eventInputSchema.safeParse({ ...validEvent, registrationOpensAt: validEvent.endsAt }).success).toBe(false);
    expect(eventInputSchema.safeParse({ ...validEvent, externalUrl: "http://example.com" }).success).toBe(false);
    expect(eventInputSchema.safeParse({ ...validEvent, externalUrl: "https://example.com" }).success).toBe(true);
  });
  it("an online event can publish before its link exists, with a reminder", () => {
    const now = new Date("2027-01-01T00:00:00Z");
    const online = { ...validEvent, venue: null, isOnline: true, meetingUrl: null };
    expect(publishChecklist(online, now)).toEqual([]);
    expect(publishReminders(online, now)).toHaveLength(1);
    expect(publishReminders({ ...online, meetingUrl: "https://meet.google.com/abc-defg-hij" }, now)).toEqual([]);
    expect(publishReminders({ ...validEvent, meetingUrl: null }, now)).toEqual([]);
    expect(publishChecklist({ ...validEvent, venue: null, isOnline: false }, now)).toHaveLength(1);
  });
});

describe("form builder validation", () => {
  it("needs options for dropdowns and unique ids", () => {
    const r = registrationFormSchema.safeParse([
      { id: "year", label: "Year", type: "select", required: true, options: ["1st"] },
      { id: "year", label: "Again", type: "text", required: false },
    ]);
    expect(r.success).toBe(false);
    const messages = r.error!.issues.map((i) => i.message).join(" ");
    expect(messages).toContain("two options");
    expect(messages).toContain("Duplicate");
  });
  it("drops stray options from non-dropdown questions", () => {
    const r = registrationFormSchema.parse([{ id: "gh", label: "GitHub", type: "url", required: false, options: ["x"] }]);
    expect(r[0]).toEqual({ id: "gh", label: "GitHub", type: "url", required: false });
  });
});

describe("CSV export", () => {
  it("quotes properly and neutralises spreadsheet formulas", () => {
    const csv = toCsv([["name", "note"], ['Asha "A" Rawat', "=HYPERLINK(\"http://x\")"], ["Dev, R", null]]);
    expect(csv).toBe('name,note\r\n"Asha ""A"" Rawat","\'=HYPERLINK(""http://x"")"\r\n"Dev, R",\r\n');
  });
});

describe("ticket codes", () => {
  it("normalises scanner input", () => {
    expect(normaliseTicketCode(" gdg:01hzx abcd \n")).toBe("01HZXABCD");
  });
});

describe("emails", () => {
  const ctx = {
    siteUrl: "https://gdg.example",
    user: { name: "Asha <script>", email: "asha@example.com" },
    event: {
      title: "Flutter & Firebase",
      slug: "flutter",
      startsAt: new Date("2027-01-18T04:30:00Z"),
      endsAt: new Date("2027-01-18T07:30:00Z"),
      timezone: "Asia/Kolkata",
      venue: "CSIT Lab 3",
      isOnline: false,
      meetingUrl: null,
    },
    registrationId: "00000000-0000-0000-0000-000000000001",
  };
  it("shows IST times, links the ticket and escapes HTML", () => {
    const m = renderEmail("confirmed", ctx);
    expect(m.subject).toBe("You're registered: Flutter & Firebase");
    expect(m.text).toContain("10:00 IST");
    expect(m.text).toContain("https://gdg.example/app/tickets/00000000-0000-0000-0000-000000000001");
    expect(m.html).toContain("Flutter &amp; Firebase");
    expect(m.html).not.toContain("<script>");
  });
  it("console transport is the default; ses needs a sender", () => {
    expect(mailerFromEnv({} as NodeJS.ProcessEnv).name).toBe("console");
    expect(() => mailerFromEnv({ MAIL_TRANSPORT: "ses" } as unknown as NodeJS.ProcessEnv)).toThrow(/MAIL_FROM/);
    expect(consoleMailer(() => {}).name).toBe("console");
  });
  it("backs off exponentially, capped at an hour", () => {
    expect([1, 2, 3, 6, 10].map((a) => backoffMs(a) / 60_000)).toEqual([2, 4, 8, 60, 60]);
  });
});
