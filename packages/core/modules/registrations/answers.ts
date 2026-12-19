import { z } from "zod";
import type { FormQuestion } from "@gdg/core/db/schema";

/** Builds a Zod schema from an event's registration form so answers are validated server-side. */
export function buildAnswersSchema(form: FormQuestion[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const q of form) {
    let field: z.ZodType;
    switch (q.type) {
      case "checkbox":
        // A ticked HTML checkbox posts "on"; only checkbox questions read it as true (a text answer "on" stays text).
        field = z.preprocess(
          (v) => (v === "on" ? true : v),
          q.required ? z.literal(true, { error: `${q.label} is required` }) : z.boolean().optional(),
        );
        break;
      case "select": {
        const options = q.options ?? [];
        const choice = z.string().refine((v) => options.includes(v), { message: `Choose an option for ${q.label}` });
        field = q.required ? choice : choice.optional();
        break;
      }
      case "url": {
        const url = z.url({ error: `${q.label} must be a valid URL` }).max(500);
        field = q.required ? url : url.optional().or(z.literal(""));
        break;
      }
      default: {
        const max = q.type === "textarea" ? 2000 : 300;
        const text = z.string().trim().max(max);
        field = q.required ? text.min(1, { error: `${q.label} is required` }) : text.optional();
      }
    }
    shape[q.id] = field;
  }
  // .strict(): unknown keys are rejected rather than silently stored.
  return z.object(shape).strict();
}
