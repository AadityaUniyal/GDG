import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

import { isPublicTag, revalidateToken } from "@gdg/core/lib/public-cache";

describe("public cache revalidation", () => {
  it("only allows tags the public site caches with", () => {
    for (const t of ["events", "stats", "showcase", "openings", "team", "team:2026-27", "event:intro-to-flutter", "profile:tester-dev", "event-seats:0b7c1d9e-2f4a-4c1b-9d3e-5a6b7c8d9e0f"]) {
      expect(isPublicTag(t)).toBe(true);
    }
    for (const t of ["", "admin", "events ", "event:../x", "profile:A", "event-seats:1", 42, null]) {
      expect(isPublicTag(t)).toBe(false);
    }
  });

  it("derives no token from a missing or short secret", () => {
    expect(revalidateToken("")).toBeNull();
    expect(revalidateToken("short")).toBeNull();
    const a = revalidateToken("x".repeat(32));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(revalidateToken("y".repeat(32))).not.toBe(a);
  });
});
