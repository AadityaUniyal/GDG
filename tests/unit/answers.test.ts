import { describe, expect, it } from "vitest";
import type { FormQuestion } from "@gdg/core/db/schema";
import { buildAnswersSchema } from "@gdg/core/modules/registrations/answers";

const form: FormQuestion[] = [
  { id: "year", label: "Year", type: "select", required: true, options: ["1st", "2nd"] },
  { id: "github", label: "GitHub", type: "url", required: false },
  { id: "coc", label: "Code of Conduct", type: "checkbox", required: true },
  { id: "why", label: "Why", type: "textarea", required: false },
];
const schema = buildAnswersSchema(form);

describe("buildAnswersSchema", () => {
  it("accepts valid answers", () => {
    expect(schema.safeParse({ year: "2nd", coc: true, github: "https://github.com/x" }).success).toBe(true);
    expect(schema.safeParse({ year: "1st", coc: true, github: "" }).success).toBe(true);
  });
  it("rejects missing required, bad options, bad URLs and unknown keys", () => {
    expect(schema.safeParse({ coc: true }).success).toBe(false);
    expect(schema.safeParse({ year: "5th", coc: true }).success).toBe(false);
    expect(schema.safeParse({ year: "1st" }).success).toBe(false);
    expect(schema.safeParse({ year: "1st", coc: true, github: "not a url" }).success).toBe(false);
    expect(schema.safeParse({ year: "1st", coc: true, isAdmin: true }).success).toBe(false);
  });
  it("reads a ticked checkbox's \"on\" as true, but leaves a text answer of \"on\" as text", () => {
    const r = schema.safeParse({ year: "1st", coc: "on", why: "on" });
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ coc: true, why: "on" });
  });
  it("caps free-text length", () => {
    expect(schema.safeParse({ year: "1st", coc: true, why: "x".repeat(2001) }).success).toBe(false);
  });
});
