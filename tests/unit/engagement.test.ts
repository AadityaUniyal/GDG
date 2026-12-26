import { describe, expect, it } from "vitest";
import { sessionInputSchema } from "@gdg/core/modules/engagement/agenda";
import { openingInputSchema } from "@gdg/core/modules/members/openings";
import { renderEmail } from "@gdg/core/modules/notifications/templates";

const start = new Date("2027-01-10T10:00:00Z");
const end = new Date("2027-01-10T11:00:00Z");

describe("agenda session input", () => {
  it("parses speaker lines with optional title and org", () => {
    const r = sessionInputSchema.parse({
      title: "Intro to Firebase",
      startsAt: start,
      endsAt: end,
      speakers: "Asha Rawat | Android lead | GDG GEU\n\n  Ravi  \n",
    });
    expect(r.speakers).toEqual([
      { name: "Asha Rawat", title: "Android lead", org: "GDG GEU" },
      { name: "Ravi", title: null, org: null },
    ]);
  });

  it("rejects end before start and too many speakers", () => {
    expect(sessionInputSchema.safeParse({ title: "x y", startsAt: end, endsAt: start }).success).toBe(false);
    expect(sessionInputSchema.safeParse({ title: "Panel", startsAt: start, endsAt: end, speakers: "a\nb\nc\nd\ne" }).success).toBe(false);
  });
});

describe("team opening input", () => {
  it("treats an empty apply link as none and refuses http links", () => {
    const base = { title: "Android lead", domain: "tech", description: "Run the Android study jam.", closesAt: null };
    expect(openingInputSchema.parse({ ...base, applyUrl: "" }).applyUrl).toBeNull();
    expect(openingInputSchema.safeParse({ ...base, applyUrl: "http://forms.gle/x" }).success).toBe(false);
    expect(openingInputSchema.safeParse({ ...base, domain: "faculty", applyUrl: "" }).success).toBe(false);
  });
});

describe("reminder email", () => {
  const ctx = {
    siteUrl: "https://example.test",
    user: { name: "Asha Rawat", email: "asha@example.test" },
    event: {
      title: "Flutter <Day>",
      slug: "flutter-day",
      startsAt: start,
      endsAt: end,
      timezone: "Asia/Kolkata",
      venue: "Lab 4",
      isOnline: false,
      meetingUrl: null,
      prepMd: "- Install Flutter SDK\n- Bring a <charged> laptop",
    },
    registrationId: "00000000-0000-0000-0000-000000000001",
  };

  it("includes the prep checklist, escaped, and links the ticket", () => {
    const m = renderEmail("reminder", ctx);
    expect(m.subject).toBe("Tomorrow: Flutter <Day>");
    expect(m.html).toContain("Install Flutter SDK");
    expect(m.html).toContain("Bring a &lt;charged&gt; laptop");
    expect(m.html).not.toContain("<charged>");
    expect(m.html).toContain("/app/tickets/00000000-0000-0000-0000-000000000001");
    expect(m.text).toContain("Before you come:");
  });

  it("sends event-portal people to the portal, never the raw meeting link", () => {
    const hubCtx = { ...ctx, event: { ...ctx.event, isOnline: true, venue: null, meetingUrl: "https://meet.google.com/abc-defg-hij", hub: true } };
    for (const kind of ["confirmed", "promoted", "reminder"] as const) {
      const m = renderEmail(kind, hubCtx);
      expect(m.html).not.toContain("meet.google.com");
      expect(m.text).not.toContain("meet.google.com");
      expect(m.html).toContain("https://example.test/e/flutter-day");
    }
    // Other online events still get their join link.
    const plainOnline = renderEmail("confirmed", { ...hubCtx, event: { ...hubCtx.event, hub: false } });
    expect(plainOnline.html).toContain("meet.google.com/abc-defg-hij");
  });

  it("leaves the checklist out when there is none", () => {
    const m = renderEmail("reminder", { ...ctx, event: { ...ctx.event, prepMd: "" } });
    expect(m.text).not.toContain("Before you come");
  });
});
