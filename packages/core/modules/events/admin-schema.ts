/**
 * Validation for event editing (admin). Kept separate from commands so the same rules can be
 * unit-tested and reused by the form builder preview.
 */
import { z } from "zod";
import { EVENT_BANNERS, EVENT_COLOURS, EVENT_SKINS, eventKindEnum, eventLevelEnum, LEADERBOARD_VISIBILITY } from "@gdg/core/db/schema";
import type { FormQuestion } from "@gdg/core/db/schema";
import { normaliseMeetingLink } from "../hub/links";

export const FORM_QUESTION_TYPES = ["text", "textarea", "select", "checkbox", "url"] as const;
export const MAX_FORM_QUESTIONS = 20;

export const formQuestionSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_]{1,40}$/, "Question ids use a–z, 0–9 and _"),
    label: z.string().trim().min(1, "Every question needs a label").max(200),
    type: z.enum(FORM_QUESTION_TYPES),
    required: z.boolean(),
    options: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
  })
  .superRefine((q, ctx) => {
    if (q.type === "select" && (!q.options || q.options.length < 2)) {
      ctx.addIssue({ code: "custom", message: `"${q.label}" needs at least two options`, path: ["options"] });
    }
  })
  .transform((q): FormQuestion => (q.type === "select" ? q : { id: q.id, label: q.label, type: q.type, required: q.required }));

export const registrationFormSchema = z
  .array(formQuestionSchema)
  .max(MAX_FORM_QUESTIONS, `At most ${MAX_FORM_QUESTIONS} questions`)
  .superRefine((qs, ctx) => {
    const seen = new Set<string>();
    for (const q of qs) {
      if (seen.has(q.id)) ctx.addIssue({ code: "custom", message: `Duplicate question id "${q.id}"` });
      seen.add(q.id);
    }
  });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

/** The event's meeting link: any https call link (Meet, Zoom, Teams…) or a bare Meet code, stored normalised. */
const meetingLink = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const url = normaliseMeetingLink(v);
    if (!url) ctx.addIssue({ code: "custom", message: "Paste a meeting link that starts with https:// (Meet, Zoom, Teams…), or a Meet code" });
    return url;
  });

const optionalUrl = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.url({ protocol: /^https$/, message: "Use a full https:// link" }).nullable())
  .nullable()
  .optional()
  .transform((v) => v ?? null);

/** "Flutter, Gemini API" -> ["Flutter", "Gemini API"]: trimmed, de-duplicated (case-insensitive), at most 6. */
export const topicsSchema = z
  .string()
  .default("")
  .transform((v) => {
    const seen = new Set<string>();
    return v
      .split(",")
      .map((t) => t.trim().replace(/\s+/g, " "))
      .filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()));
  })
  .pipe(z.array(z.string().max(30, "Keep each topic under 30 characters")).max(6, "At most 6 topics"));

/** The checklist as items: one per non-empty line, leading "-", "*" or "[ ]" removed. */
export function prepItems(prepMd: string): string[] {
  return prepMd
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•]|\[\s?\])\s*/, "").trim())
    .filter(Boolean);
}

/** Empty, or a single emoji (one grapheme that is a pictograph). */
const emojiSchema = z
  .string()
  .trim()
  .max(16)
  .refine((v) => {
    if (v === "") return true;
    const parts = [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(v)];
    return parts.length === 1 && /\p{Extended_Pictographic}/u.test(v);
  }, "Use a single emoji, or leave it empty");

export const eventThemeSchema = z.object({
  colour: z.enum(EVENT_COLOURS, { message: "Pick a card colour" }),
  banner: z.enum(EVENT_BANNERS, { message: "Pick a banner" }),
  emoji: emojiSchema,
  bannerImageUrl: optionalUrl,
  // Optional in input so older forms and callers keep working; events without one use the standard hub look.
  skin: z.enum(EVENT_SKINS, { message: "Pick a hub look" }).default("gdg"),
});

export const eventFeaturesSchema = z.object({
  challenges: z.boolean(),
  leaderboard: z.boolean(),
  leaderboardVisibility: z.enum(LEADERBOARD_VISIBILITY, { message: "Pick who can see the leaderboard" }),
  leaderboardFrozen: z.boolean(),
  announcements: z.boolean(),
  agenda: z.boolean(),
  resources: z.boolean(),
  hub: z.boolean().default(false),
  projects: z.boolean().default(false),
  attendancePoints: z.number({ message: "Attendance points must be a number" }).int("Use a whole number").min(0).max(100, "At most 100 points a session").default(0),
  /** Never taken from the form: the server stamps it when the board is frozen. */
  leaderboardFrozenAt: z.string().nullable().default(null),
});

export const eventInputSchema = z
  .object({
    title: z.string().trim().min(3, "Title is too short").max(120),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens")
      .max(80),
    summary: z.string().trim().min(10, "Write a one-line summary (10+ characters)").max(280),
    bodyMd: z.string().max(20_000).default(""),
    kind: z.enum(eventKindEnum.enumValues),
    startsAt: z.date({ message: "Start time is required" }),
    endsAt: z.date({ message: "End time is required" }),
    venue: optionalText(200),
    isOnline: z.boolean(),
    meetingUrl: meetingLink,
    externalUrl: optionalUrl,
    interestFormUrl: optionalUrl,
    communityUrl: optionalUrl,
    capacity: z.number().int().positive("Capacity must be at least 1").max(100_000).nullable(),
    waitlistEnabled: z.boolean(),
    registrationOpensAt: z.date().nullable(),
    registrationClosesAt: z.date().nullable(),
    level: z
      .enum(eventLevelEnum.enumValues)
      .nullable()
      .optional()
      .transform((v) => v ?? null),
    topics: topicsSchema,
    prepMd: z.string().trim().max(2000, "Keep the checklist under 2,000 characters").default(""),
    theme: eventThemeSchema,
    features: eventFeaturesSchema,
  })
  .superRefine((e, ctx) => {
    if (e.endsAt <= e.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "End must be after start" });
    if (e.registrationOpensAt && e.registrationClosesAt && e.registrationClosesAt <= e.registrationOpensAt) {
      ctx.addIssue({ code: "custom", path: ["registrationClosesAt"], message: "Closing must be after opening" });
    }
    if (e.registrationOpensAt && e.registrationOpensAt >= e.endsAt) {
      ctx.addIssue({ code: "custom", path: ["registrationOpensAt"], message: "Registration has to open before the event ends" });
    }
    if (e.registrationClosesAt && e.registrationClosesAt > e.endsAt) {
      ctx.addIssue({ code: "custom", path: ["registrationClosesAt"], message: "Registration can't close after the event ends" });
    }
    if (!e.isOnline && !e.venue) ctx.addIssue({ code: "custom", path: ["venue"], message: "Add a venue, or mark the event online" });
    if (e.theme.banner === "photo" && !e.theme.bannerImageUrl) {
      ctx.addIssue({ code: "custom", path: ["theme"], message: "The photo banner needs an image link" });
    }
  });

export type EventInput = z.output<typeof eventInputSchema>;

/** Things that must be true before an event goes public (DESIGN.md §17.5 pre-publish checklist). */
export function publishChecklist(e: {
  summary: string;
  startsAt: Date;
  endsAt: Date;
  venue: string | null;
  isOnline: boolean;
  meetingUrl: string | null;
}, now: Date): string[] {
  const problems: string[] = [];
  if (e.endsAt <= now) problems.push("The event has already ended");
  if (!e.isOnline && !e.venue) problems.push("Add a venue");
  if (e.summary.trim().length < 10) problems.push("Write a summary");
  return problems;
}

/**
 * Things worth fixing that don't block publishing. An online event can open registration before its meeting link
 * exists (links often come a day before); until then confirmed people see "Link coming soon".
 */
export function publishReminders(e: { endsAt: Date; isOnline: boolean; meetingUrl: string | null }, now: Date): string[] {
  const reminders: string[] = [];
  if (e.endsAt > now && e.isOnline && !e.meetingUrl) {
    reminders.push("Add the meeting link before the event starts. Until then, confirmed people see “Link coming soon”, and emails sent before then go out without it.");
  }
  return reminders;
}
