import { describe, expect, it } from "vitest";
import { withExplicitSslMode } from "@gdg/core/lib/db/ssl";

const base = "postgresql://u:p@ep-x-pooler.ap-southeast-1.aws.neon.tech/neondb";

describe("withExplicitSslMode", () => {
  it.each(["prefer", "require", "verify-ca"])("writes out verify-full for sslmode=%s", (mode) => {
    const out = new URL(withExplicitSslMode(`${base}?sslmode=${mode}&channel_binding=require`));
    expect(out.searchParams.get("sslmode")).toBe("verify-full");
    expect(out.searchParams.get("channel_binding")).toBe("require");
    expect(out.username).toBe("u");
    expect(out.password).toBe("p");
    expect(out.hostname).toBe("ep-x-pooler.ap-southeast-1.aws.neon.tech");
    expect(out.pathname).toBe("/neondb");
  });

  it.each([
    `${base}`,
    `${base}?sslmode=disable`,
    `${base}?sslmode=verify-full`,
    `${base}?sslmode=require&uselibpqcompat=true`,
    "postgres://localhost:5433/postgres",
    "not a url",
  ])("leaves %s unchanged", (url) => {
    expect(withExplicitSslMode(url)).toBe(url);
  });

  it("passes undefined through", () => {
    expect(withExplicitSslMode(undefined)).toBeUndefined();
  });
});
