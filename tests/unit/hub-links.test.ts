/** What admins paste into the hub: GitHub repository links and Google Meet links. */
import { describe, expect, it } from "vitest";
import { normaliseMeet, normaliseRepo, parsePullRequestUrl, parseRepoPaste } from "@gdg/core/modules/hub/links";

describe("normaliseRepo", () => {
  it.each([
    ["https://github.com/Flutter/Samples", "flutter/samples"],
    ["github.com/flutter/samples/", "flutter/samples"],
    ["https://www.github.com/flutter/samples/issues/12", "flutter/samples"],
    ["https://github.com/flutter/samples/pull/3#discussion", "flutter/samples"],
    ["https://github.com/flutter/samples.git", "flutter/samples"],
    ["git@github.com:flutter/samples.git", "flutter/samples"],
    ["flutter/samples", "flutter/samples"],
    ["  owner/repo.name_1  ", "owner/repo.name_1"],
  ])("reads %s", (input, out) => expect(normaliseRepo(input)).toBe(out));

  it.each(["", "flutter", "https://gitlab.com/a/b", "https://example.com/a/b", "-bad/repo", "a/..", "owner/has space"])("rejects %s", (input) =>
    expect(normaliseRepo(input)).toBeNull(),
  );
});

describe("parseRepoPaste", () => {
  it("splits on lines, commas and spaces, keeps order and reports problems", () => {
    const r = parseRepoPaste("https://github.com/a/one\nb/two, a/one  https://gitlab.com/x/y\n\nc/three");
    expect(r.repos).toEqual(["a/one", "b/two", "c/three"]);
    expect(r.duplicates).toBe(1);
    expect(r.invalid).toEqual(["https://gitlab.com/x/y"]);
  });

  it("stops at the limit", () => {
    expect(parseRepoPaste("a/1 a/2 a/3", 2).repos).toEqual(["a/1", "a/2"]);
  });
});

describe("normaliseMeet", () => {
  it.each([
    ["https://meet.google.com/abc-defg-hij", "https://meet.google.com/abc-defg-hij"],
    ["meet.google.com/ABC-DEFG-HIJ?authuser=1", "https://meet.google.com/abc-defg-hij"],
    ["abc-defg-hij", "https://meet.google.com/abc-defg-hij"],
    ["http://meet.google.com/abc-defg-hij/", "https://meet.google.com/abc-defg-hij"],
  ])("reads %s", (input, out) => expect(normaliseMeet(input)).toBe(out));

  it.each(["", "https://zoom.us/j/123", "https://meet.google.com/a/b", "ab", "abc defg"])("rejects %s", (input) => expect(normaliseMeet(input)).toBeNull());
});

describe("parsePullRequestUrl", () => {
  it("reads a pull request link", () => {
    expect(parsePullRequestUrl("https://github.com/Owner/Repo/pull/42/files")).toEqual({ repo: "owner/repo", number: 42 });
  });
  it("rejects issues and other sites", () => {
    expect(parsePullRequestUrl("https://github.com/owner/repo/issues/42")).toBeNull();
    expect(parsePullRequestUrl("https://gitlab.com/owner/repo/pull/42")).toBeNull();
  });
});
