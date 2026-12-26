/**
 * Event hub (/e/[slug]): event-scoped staff, day banners, GitHub projects and online attendance. Owned by: modules/hub.
 *
 * Everything here is additive: existing event, registration and challenge tables keep working unchanged.
 */
import { sql } from "drizzle-orm";
import { boolean, check, date, index, jsonb, pgEnum, pgTable, primaryKey, smallint, text, unique, uuid } from "drizzle-orm/pg-core";
import { createdAt, tstz, updatedAt } from "./_columns";
import { users } from "./auth";
import { eventSessions, events } from "./events";
import { registrations } from "./registrations";

/** Forky's moods (the mascot was called Pixel; the type keeps that name so stored values stay valid). The day banner and pages pick one; the drawings live in the skin. */
export const PIXEL_MOODS = [
  "happy",
  "stuck",
  "reading",
  "ci-failed",
  "pr-opened",
  "listening",
  "typing",
  "climbing",
  "sleepy",
  "celebrate",
] as const;
export type PixelMood = (typeof PIXEL_MOODS)[number];

/** A role that reaches one event only. Global lead/admin roles are unchanged and still reach every event. */
export const eventStaffRoleEnum = pgEnum("event_staff_role", ["organiser", "mentor"]);
export type EventStaffRole = (typeof eventStaffRoleEnum.enumValues)[number];

export const eventStaff = pgTable(
  "event_staff",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: eventStaffRoleEnum("role").notNull(),
    grantedBy: text("granted_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] }), index("event_staff_user_idx").on(t.userId)],
);

/** Where a banner shows: before the event starts, on one day (IST date), or after it ends. */
export const EVENT_DAY_SLOTS = ["before", "day", "after"] as const;
export type EventDaySlot = (typeof EVENT_DAY_SLOTS)[number];

export const eventDays = pgTable(
  "event_days",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    slot: text("slot").$type<EventDaySlot>().notNull().default("day"),
    /** Calendar date in India time (the banner switches at 00:00 IST). Null for the before/after banners. */
    day: date("day", { mode: "string" }),
    /** Short stage label, e.g. "Discover". */
    stage: text("stage").notNull(),
    headline: text("headline").notNull(),
    bodyMd: text("body_md").notNull().default(""),
    mood: text("mood").$type<PixelMood>().notNull().default("happy"),
    /** One of EVENT_COLOURS. */
    colour: text("colour").notNull().default("green"),
    ctaLabel: text("cta_label"),
    /** An https link, or an in-hub target such as "task:<id>" or "session:<id>". */
    ctaTarget: text("cta_target"),
    updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("event_days_one_per_slot").on(t.eventId, t.slot, t.day).nullsNotDistinct(),
    check("event_days_slot_valid", sql`${t.slot} in ('before','day','after')`),
    check("event_days_day_matches_slot", sql`(${t.slot} = 'day') = (${t.day} is not null)`),
    check("event_days_stage_length", sql`char_length(${t.stage}) between 1 and 40`),
    check("event_days_headline_length", sql`char_length(${t.headline}) between 1 and 140`),
    check("event_days_body_length", sql`char_length(${t.bodyMd}) <= 2000`),
    check("event_days_mood_valid", sql`${t.mood} in (${sql.raw(PIXEL_MOODS.map((m) => `'${m}'`).join(","))})`),
    check("event_days_colour_valid", sql`${t.colour} in ('blue','green','yellow','red')`),
    check(
      "event_days_cta_complete",
      sql`(${t.ctaLabel} is null) = (${t.ctaTarget} is null) and (${t.ctaLabel} is null or char_length(${t.ctaLabel}) between 1 and 40)`,
    ),
    check(
      "event_days_cta_target",
      sql`${t.ctaTarget} is null or ${t.ctaTarget} ~ '^(https://|task:|session:)' and char_length(${t.ctaTarget}) <= 500`,
    ),
  ],
);

/** GitHub details cached on the server; the browser never calls GitHub. */
/** One open issue with the project's beginner label, as cached from GitHub. */
export type ProjectIssue = {
  number: number;
  title: string;
  url: string;
  /** Someone is assigned on GitHub ("someone's on it"). */
  assigned: boolean;
  comments: number;
  labels: string[];
  updatedAt: string;
};

/** Which contributor files GitHub's community profile found. */
export type ProjectCommunity = {
  health: number | null;
  readme: boolean;
  contributing: boolean;
  license: boolean;
  codeOfConduct: boolean;
  issueTemplate: boolean;
  prTemplate: boolean;
  /** Link to the contributing guide on GitHub, wherever the repo keeps it. */
  contributingUrl?: string | null;
};

/**
 * What the hub shows about a repository, cached from GitHub's public REST API (refreshed every few hours and on
 * "Refresh now"). Admins only paste the link; everything here is derived.
 */
export type ProjectGithub = {
  fullName: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks?: number;
  openIssues: number;
  goodFirstIssues: number;
  pushedAt: string | null;
  archived: boolean;
  defaultBranch?: string;
  homepage?: string | null;
  topics?: string[];
  licenseName?: string | null;
  /** Up to 30 open issues with the project's label, newest activity first (pull requests removed). */
  issues?: ProjectIssue[];
  community?: ProjectCommunity | null;
  /** Set when the last refresh failed (e.g. the repo was renamed or made private). */
  error?: string | null;
};

export const PROJECT_DIFFICULTY = ["beginner", "intermediate", "advanced"] as const;
export type ProjectDifficulty = (typeof PROJECT_DIFFICULTY)[number];

export const eventProjects = pgTable(
  "event_projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    /** "owner/name", lower case. */
    repo: text("repo").notNull(),
    /** Organiser's own description, shown above GitHub's. */
    notesMd: text("notes_md").notNull().default(""),
    setupMd: text("setup_md").notNull().default(""),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    difficulty: text("difficulty").$type<ProjectDifficulty>(),
    issueLabel: text("issue_label").notNull().default("good first issue"),
    sortOrder: smallint("sort_order").notNull().default(0),
    hidden: boolean("hidden").notNull().default(false),
    github: jsonb("github").$type<ProjectGithub>(),
    fetchedAt: tstz("fetched_at"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("event_projects_one_per_repo").on(t.eventId, t.repo),
    index("event_projects_event_idx").on(t.eventId, t.sortOrder),
    check("event_projects_repo_format", sql`${t.repo} ~ '^[a-z0-9-]{1,39}/[a-z0-9._-]{1,100}$'`),
    check("event_projects_notes_length", sql`char_length(${t.notesMd}) <= 5000 and char_length(${t.setupMd}) <= 5000`),
    check("event_projects_tags_count", sql`cardinality(${t.tags}) <= 8`),
    check(
      "event_projects_difficulty_valid",
      sql`${t.difficulty} is null or ${t.difficulty} in ('beginner','intermediate','advanced')`,
    ),
    check("event_projects_label_length", sql`char_length(${t.issueLabel}) between 1 and 50`),
  ],
);

export const attendanceByEnum = pgEnum("attendance_by", ["self", "organiser"]);

/** Online attendance: "I'm here" during a live session. Separate from in-person check-in and study-jam ticks. */
export const sessionAttendance = pgTable(
  "session_attendance",
  {
    /** Also the points ledger source id for attendance points. */
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => eventSessions.id, { onDelete: "cascade" }),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    by: attendanceByEnum("by").notNull().default("self"),
    markedBy: text("marked_by").references(() => users.id, { onDelete: "set null" }),
    markedAt: tstz("marked_at").notNull().defaultNow(),
    /** When the person verified their GDG Pass on the way into the call (/e/slug/join). Null = not verified. */
    verifiedAt: tstz("verified_at"),
  },
  (t) => [
    unique("session_attendance_once").on(t.sessionId, t.registrationId),
    index("session_attendance_registration_idx").on(t.registrationId),
  ],
);
