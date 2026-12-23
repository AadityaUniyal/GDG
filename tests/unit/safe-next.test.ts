import { describe, expect, it } from "vitest";
import { safeNext } from "@gdg/core/lib/auth/providers";
import { dashboardFor } from "@gdg/core/lib/auth/permissions";

describe("safeNext (open-redirect guard)", () => {
  it("allows same-site paths", () => {
    expect(safeNext("/events/devfest")).toBe("/events/devfest");
  });
  it("rejects external and protocol-relative URLs", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", null, ""]) {
      expect(safeNext(bad)).toBe("/dashboard");
    }
  });
});

describe("dashboardFor", () => {
  it("sends staff to the Console and members to GDG Pass", () => {
    expect(dashboardFor(["member", "lead"])).toBe("/admin");
    expect(dashboardFor(["member", "volunteer"])).toBe("/admin");
    expect(dashboardFor(["member"])).toBe("/app");
    expect(dashboardFor([])).toBe("/app");
  });
});
