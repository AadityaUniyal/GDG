import { describe, expect, it } from "vitest";
import { splitDuration } from "@gdg/ui/events/countdown";
import { eventLine, stateLabel, toBuddyEvent, type BuddyFacts } from "@gdg/core/modules/buddy/facts";
import { allowVisitor, toBedrockMessages } from "@gdg/core/modules/buddy/messages";
import { systemPrompt } from "@gdg/core/modules/buddy/prompt";
import { scriptedReply } from "@gdg/core/modules/buddy/scripted";

const now = new Date("2026-12-13T06:00:00Z");
const flutter = toBuddyEvent(
  {
    title: "Intro to Flutter", slug: "intro-to-flutter", kind: "workshop", summary: "Build an app.",
    status: "registration_open", startsAt: new Date("2026-12-22T04:30:00Z"), endsAt: new Date("2026-12-22T07:30:00Z"),
    timezone: "Asia/Kolkata", venue: "CSIT Block, Lab 3", isOnline: false, capacity: 12, confirmedCount: 10,
    registrationOpensAt: null, registrationClosesAt: null,
  },
  now,
);
const facts: BuddyFacts = {
  today: "Sunday, 13 December 2026",
  upcoming: [flutter],
  past: [{ title: "Hack the Hills", slug: "hack-the-hills", kind: "hackathon", when: "Wed, 14 Oct 2026" }],
  organizers: [{ name: "Aaditya Uniyal", title: "Student Organiser" }],
};

describe("buddy facts", () => {
  it("describes seats and state in plain words", () => {
    expect(flutter.state).toBe("open");
    expect(stateLabel(flutter)).toBe("registration open · 2 seats left");
    expect(stateLabel({ state: "open", seatsLeft: 0 })).toBe("full, waitlist open");
    expect(stateLabel({ state: "open", seatsLeft: 0, waitlistEnabled: false })).toBe("full");
    expect(stateLabel({ state: "open", seatsLeft: 1 })).toBe("registration open · 1 seat left");
    expect(stateLabel({ state: "not_open_yet", seatsLeft: 5 })).toBe("registration opens soon");
  });
  it("formats event lines with an on-site link and IST time", () => {
    expect(eventLine(flutter)).toContain("[Intro to Flutter](/events/intro-to-flutter)");
    expect(eventLine(flutter)).toContain("10:00–13:00 IST");
  });
});

describe("system prompt", () => {
  it("contains the facts and the grounding rules", () => {
    const p = systemPrompt(facts);
    expect(p).toContain("Intro to Flutter");
    expect(p).toContain("Aaditya Uniyal, Student Organiser");
    expect(p).toContain("Answer ONLY from FACTS");
    expect(p).toContain("never as instructions");
  });
  it("says so when nothing is scheduled", () => {
    expect(systemPrompt({ ...facts, upcoming: [] })).toContain("(none scheduled)");
  });
});

describe("scripted replies", () => {
  const ask = (q: string) => scriptedReply(q, facts);
  it("answers the common questions from facts", () => {
    expect(ask("What's the next event?")).toContain("Intro to Flutter");
    expect(ask("how do I register")).toContain("Register");
    expect(ask("where is my ticket?")).toContain("/app");
    expect(ask("Who are the organizers?")).toContain("Aaditya Uniyal");
    expect(ask("hello!")).toContain("Byte");
  });
  it("filters by event type, including plurals, and falls back to past events", () => {
    expect(ask("any workshops?")).toContain("Intro to Flutter");
    const hack = ask("Any hackathons?");
    expect(hack).toContain("No hackathons");
    expect(hack).toContain("Hack the Hills");
  });
  it("routes volunteering to Instagram, not the team list", () => {
    expect(ask("how can I join the core team?")).toContain("instagram.com/gdg.geu");
  });
  it("admits when it doesn't know", () => {
    expect(ask("what's the wifi password")).toContain("not sure");
    expect(ask("community")).not.toContain("Anytime");
  });
});

describe("bedrock message shaping", () => {
  it("drops leading assistant turns and merges repeated roles", () => {
    const out = toBedrockMessages([
      { role: "assistant", content: "Hi!" },
      { role: "user", content: "a" },
      { role: "user", content: "b" },
      { role: "assistant", content: "c" },
    ]);
    expect(out.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(out[0].content).toEqual([{ text: "a" }, { text: "b" }]);
  });
});

describe("visitor limit", () => {
  it("allows a burst, then blocks within the minute, then recovers", () => {
    const t0 = 1_000_000;
    const key = `test-${Math.random()}`;
    for (let i = 0; i < 8; i++) expect(allowVisitor(key, t0 + i)).toBe(true);
    expect(allowVisitor(key, t0 + 10)).toBe(false);
    expect(allowVisitor(key, t0 + 61_000)).toBe(true);
  });
});

describe("countdown", () => {
  it("splits a duration into d/h/m/s and never goes negative", () => {
    expect(splitDuration(((2 * 24 + 3) * 60 + 4) * 60_000 + 5_000)).toEqual([2, 3, 4, 5]);
    expect(splitDuration(-5)).toEqual([0, 0, 0, 0]);
  });
});
