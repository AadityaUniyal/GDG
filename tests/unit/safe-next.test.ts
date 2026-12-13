import { describe, expect, it } from "vitest";
import { safeNext } from "@gdg/core/lib/auth/providers";

describe("safeNext (open-redirect guard)", () => {
  it("allows same-site paths", () => {
    expect(safeNext("/events/devfest")).toBe("/events/devfest");
  });
  it("rejects external and protocol-relative URLs", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", null, ""]) {
      expect(safeNext(bad)).toBe("/app");
    }
  });
});
