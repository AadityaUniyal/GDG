/** Links into an event hub: participants' view by default, the team view only on purpose. */
import { describe, expect, it } from "vitest";
import { eventHref, hubTeamHref, hubTeamTarget } from "@/apps/web/lib/event-href";

describe("eventHref", () => {
  it("always opens the public event page, never the event portal", () => {
    expect(eventHref({ slug: "zero2pr", features: { hub: true } })).toBe("/events/zero2pr");
    expect(eventHref({ slug: "devfest", features: {} })).toBe("/events/devfest");
  });
});

describe("hubTeamHref", () => {
  it("goes through the team route, carrying where to land", () => {
    expect(hubTeamHref("zero2pr")).toBe("/e/zero2pr/team");
    expect(hubTeamHref("zero2pr", "/e/zero2pr?day=3")).toBe("/e/zero2pr/team?to=%2Fe%2Fzero2pr%3Fday%3D3");
  });
});

describe("hubTeamTarget (open-redirect guard)", () => {
  it.each([
    ["/e/zero2pr", "/e/zero2pr"],
    ["/e/zero2pr/organise", "/e/zero2pr/organise"],
    ["/e/zero2pr?day=before", "/e/zero2pr?day=before"],
  ])("keeps %s", (wanted, out) => expect(hubTeamTarget("zero2pr", wanted)).toBe(out));

  it.each([null, "", "https://evil.example", "//evil.example", "/e/zero2pr-other", "/e/other", "/admin", "/e/zero2pr/../../admin", "/e/zero2pr/\\evil"])(
    "sends %s back to the hub",
    (wanted) => expect(hubTeamTarget("zero2pr", wanted)).toBe("/e/zero2pr"),
  );
});
