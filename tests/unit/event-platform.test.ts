import { describe, expect, it } from "vitest";
import { DEFAULT_EVENT_FEATURES, DEFAULT_EVENT_THEME, resolveFeatures, resolveTheme } from "@gdg/core/db/schema/event-settings";
import { eventFeaturesSchema, eventThemeSchema } from "@gdg/core/modules/events/admin-schema";
import { isOwnerEmail, parseOwnerEmails } from "@gdg/core/lib/auth/owner";

describe("owner emails", () => {
  it("parses a comma list, lowercased and trimmed, ignoring junk", () => {
    const owners = parseOwnerEmails(" Owner@Example.com , ,not-an-email, second@example.org ");
    expect([...owners]).toEqual(["owner@example.com", "second@example.org"]);
  });
  it("blank or missing means nobody", () => {
    expect(parseOwnerEmails(undefined).size).toBe(0);
    expect(parseOwnerEmails("").size).toBe(0);
    expect(isOwnerEmail("owner@example.com", parseOwnerEmails(""))).toBe(false);
  });
  it("matches case-insensitively and exactly", () => {
    const owners = parseOwnerEmails("owner@example.com");
    expect(isOwnerEmail("OWNER@example.com", owners)).toBe(true);
    expect(isOwnerEmail("owner@example.com.evil.test", owners)).toBe(false);
    expect(isOwnerEmail("xowner@example.com", owners)).toBe(false);
    expect(isOwnerEmail(null, owners)).toBe(false);
  });
});

describe("event settings", () => {
  it("fills defaults for rows saved before a key existed", () => {
    expect(resolveTheme(null)).toEqual(DEFAULT_EVENT_THEME);
    expect(resolveFeatures({})).toEqual(DEFAULT_EVENT_FEATURES);
    expect(resolveTheme({ colour: "red" }).colour).toBe("red");
    expect(resolveFeatures({ leaderboard: true }).leaderboard).toBe(true);
  });
  it("drops unknown values instead of trusting them", () => {
    expect(resolveTheme({ colour: "purple", banner: "nope" })).toMatchObject({ colour: "blue", banner: "upcoming" });
    expect(resolveFeatures({ leaderboardVisibility: "everyone", challenges: "yes" })).toMatchObject({
      leaderboardVisibility: "public",
      challenges: false,
    });
  });
  it("theme accepts one emoji or none, and only https banner images", () => {
    const base = { colour: "yellow", banner: "celebrate", emoji: "", bannerImageUrl: "" };
    expect(eventThemeSchema.safeParse(base).success).toBe(true);
    expect(eventThemeSchema.safeParse({ ...base, emoji: "🚀" }).success).toBe(true);
    expect(eventThemeSchema.safeParse({ ...base, emoji: "👩🏽‍💻" }).success).toBe(true);
    expect(eventThemeSchema.safeParse({ ...base, emoji: "🚀🚀" }).success).toBe(false);
    expect(eventThemeSchema.safeParse({ ...base, emoji: "hi" }).success).toBe(false);
    expect(eventThemeSchema.safeParse({ ...base, colour: "purple" }).success).toBe(false);
    expect(eventThemeSchema.safeParse({ ...base, bannerImageUrl: "http://x.test/a.png" }).success).toBe(false);
    expect(eventThemeSchema.parse({ ...base, bannerImageUrl: "" }).bannerImageUrl).toBeNull();
  });
  it("features need a known leaderboard visibility", () => {
    expect(eventFeaturesSchema.safeParse(DEFAULT_EVENT_FEATURES).success).toBe(true);
    expect(eventFeaturesSchema.safeParse({ ...DEFAULT_EVENT_FEATURES, leaderboardVisibility: "" }).success).toBe(false);
  });
});
