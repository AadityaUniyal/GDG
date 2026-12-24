/**
 * Event challenges, participant submissions and the points ledger. Owned by: modules/challenges.
 *
 * Everything is individual (no teams). The leaderboard is the sum of `points_ledger.delta` per user for an event.
 * Every point comes from one ledger row tied to a submission or a manual entry, and each change is audited, so any
 * score can be traced and undone.
 */
import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgEnum, pgTable, smallint, text, unique, uuid } from "drizzle-orm/pg-core";
import { createdAt, tstz, updatedAt } from "./_columns";
import { users } from "./auth";
import { eventProjects } from "./event-hub";
import { events } from "./events";

/** What a submission may contain. A challenge accepts one or more of these. */
export const SUBMISSION_PARTS = ["link", "text", "file"] as const;
export type SubmissionPart = (typeof SUBMISSION_PARTS)[number];

/** File kinds a challenge can allow. Images are shrunk in the browser before upload; PDFs are capped by size. */
export const SUBMISSION_FILE_KINDS = ["image", "pdf"] as const;
export type SubmissionFileKind = (typeof SUBMISSION_FILE_KINDS)[number];

/** Largest file a submission may store, in bytes (2 MB). */
export const MAX_SUBMISSION_FILE_BYTES = 2 * 1024 * 1024;

export const submissionStatusEnum = pgEnum("submission_status", ["pending", "accepted", "rejected", "changes_requested"]);
export type SubmissionStatus = (typeof submissionStatusEnum.enumValues)[number];

export const pointsSourceEnum = pgEnum("points_source", ["submission", "manual", "attendance"]);

/** What kind of task a challenge is (event hub). Existing challenges read as "report". */
export const CHALLENGE_KINDS = ["report", "contribution", "quest", "showcase"] as const;
export type ChallengeKind = (typeof CHALLENGE_KINDS)[number];

/** Automatic check run on a submission. */
export const CHALLENGE_VERIFY = ["none", "github_pr", "github_quest"] as const;
export type ChallengeVerify = (typeof CHALLENGE_VERIFY)[number];

/** Result of an automatic check, stored on the submission. */
export type SubmissionMeta = {
  verify?: {
    kind: ChallengeVerify;
    ok: boolean;
    checkedAt: string;
    /** Per-check results, e.g. { repo: true, author: true, openedDuringEvent: false }. */
    checks: Record<string, boolean>;
    prState?: "open" | "closed" | "merged";
    note?: string;
  };
};
export type PointsSource = (typeof pointsSourceEnum.enumValues)[number];

export const challenges = pgTable(
  "challenges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    bodyMd: text("body_md").notNull().default(""),
    points: integer("points").notNull(),
    /** Null = draft (participants can't see it). A future time = unlocks then. */
    opensAt: tstz("opens_at"),
    /** Null = no deadline. */
    dueAt: tstz("due_at"),
    accepts: text("accepts").array().notNull().default(sql`'{link}'::text[]`),
    fileKinds: text("file_kinds").array().notNull().default(sql`'{}'::text[]`),
    /** Accepted without review (points awarded straight away). */
    autoAccept: boolean("auto_accept").notNull().default(false),
    /** How many times a participant may submit (resubmitting replaces a pending or rejected entry). */
    maxAttempts: smallint("max_attempts").notNull().default(1),
    sortOrder: smallint("sort_order").notNull().default(0),
    kind: text("kind").$type<ChallengeKind>().notNull().default("report"),
    /** Linked GitHub project (null = any repo, or not a code task). */
    projectId: uuid("project_id").references(() => eventProjects.id, { onDelete: "set null" }),
    verify: text("verify").$type<ChallengeVerify>().notNull().default("none"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("challenges_event_idx").on(t.eventId, t.opensAt),
    check("challenges_kind_valid", sql`${t.kind} in ('report','contribution','quest','showcase')`),
    check("challenges_verify_valid", sql`${t.verify} in ('none','github_pr','github_quest')`),
    check("challenges_title_length", sql`char_length(${t.title}) between 3 and 120`),
    check("challenges_body_length", sql`char_length(${t.bodyMd}) <= 20000`),
    check("challenges_points_range", sql`${t.points} between 0 and 10000`),
    check("challenges_due_after_open", sql`${t.dueAt} is null or ${t.opensAt} is null or ${t.dueAt} > ${t.opensAt}`),
    check(
      "challenges_accepts_valid",
      sql`cardinality(${t.accepts}) between 1 and 3 and ${t.accepts} <@ array['link','text','file']::text[]`,
    ),
    check("challenges_file_kinds_valid", sql`${t.fileKinds} <@ array['image','pdf']::text[]`),
    check(
      "challenges_file_kinds_needed",
      sql`not ('file' = any(${t.accepts})) or cardinality(${t.fileKinds}) >= 1`,
    ),
    check("challenges_attempts_range", sql`${t.maxAttempts} between 1 and 20`),
  ],
);

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    challengeId: uuid("challenge_id")
      .notNull()
      .references(() => challenges.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    url: text("url"),
    text: text("text"),
    /** Object key in private storage; never a public URL. */
    fileKey: text("file_key"),
    fileType: text("file_type"),
    fileBytes: integer("file_bytes"),
    status: submissionStatusEnum("status").notNull().default("pending"),
    /** Points given when accepted (may differ from the challenge's points). Null until accepted. */
    awarded: integer("awarded"),
    attempts: smallint("attempts").notNull().default(1),
    reviewedBy: text("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: tstz("reviewed_at"),
    reviewNote: text("review_note"),
    /** Automatic check results (e.g. pull-request verification). */
    meta: jsonb("meta").$type<SubmissionMeta>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("submissions_one_per_user").on(t.challengeId, t.userId),
    index("submissions_review_idx").on(t.challengeId, t.status),
    index("submissions_user_idx").on(t.userId),
    check("submissions_has_content", sql`${t.url} is not null or ${t.text} is not null or ${t.fileKey} is not null`),
    check("submissions_url_https", sql`${t.url} is null or ${t.url} ~ '^https://'`),
    check("submissions_url_length", sql`${t.url} is null or char_length(${t.url}) <= 2000`),
    check("submissions_text_length", sql`${t.text} is null or char_length(${t.text}) <= 5000`),
    check(
      "submissions_file_complete",
      sql`(${t.fileKey} is null) = (${t.fileType} is null) and (${t.fileKey} is null) = (${t.fileBytes} is null)`,
    ),
    check("submissions_file_size", sql`${t.fileBytes} is null or ${t.fileBytes} between 1 and ${sql.raw(String(MAX_SUBMISSION_FILE_BYTES))}`),
    check("submissions_awarded_when_accepted", sql`(${t.status} = 'accepted') = (${t.awarded} is not null)`),
    check("submissions_awarded_range", sql`${t.awarded} is null or ${t.awarded} between 0 and 10000`),
    check("submissions_note_length", sql`${t.reviewNote} is null or char_length(${t.reviewNote}) <= 500`),
    check("submissions_attempts_positive", sql`${t.attempts} >= 1`),
  ],
);

export const pointsLedger = pgTable(
  "points_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    delta: integer("delta").notNull(),
    reason: text("reason").notNull(),
    source: pointsSourceEnum("source").notNull(),
    /** The submission for source = submission; null for manual points. */
    sourceId: uuid("source_id"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    // A submission can be scored once; re-scoring updates that row. Manual rows have no source_id (nulls are distinct).
    unique("points_ledger_one_per_source").on(t.source, t.sourceId),
    index("points_ledger_board_idx").on(t.eventId, t.userId),
    check("points_ledger_delta_range", sql`${t.delta} between -10000 and 10000`),
    check("points_ledger_reason_length", sql`char_length(${t.reason}) between 1 and 200`),
    check("points_ledger_source_id", sql`(${t.source} = 'manual') = (${t.sourceId} is null)`),
  ],
);
