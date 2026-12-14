/**
 * What happens around an event and after it: resources, feedback, member projects, study-jam progress, and the
 * core team's open roles. Owned by: modules/engagement (resources, feedback, progress), modules/projects,
 * modules/members (openings).
 */
import { sql } from "drizzle-orm";
import { boolean, check, index, pgTable, primaryKey, smallint, text, unique, uuid } from "drizzle-orm/pg-core";
import { createdAt, tstz, updatedAt } from "./_columns";
import { users } from "./auth";
import { eventSessions, events } from "./events";
import { registrations } from "./registrations";

export const RESOURCE_KINDS = ["slides", "code", "recording", "doc", "link"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

/** Slides, repos and recordings attached to an event, usually after it ends. Public once the event is public. */
export const eventResources = pgTable(
  "event_resources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    sortOrder: smallint("sort_order").notNull().default(0),
    createdBy: text("created_by").references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    index("event_resources_event_idx").on(t.eventId, t.sortOrder),
    check("event_resources_kind_valid", sql`${t.kind} in ('slides','code','recording','doc','link')`),
    check("event_resources_title_length", sql`char_length(${t.title}) between 2 and 120`),
    check("event_resources_url_https", sql`${t.url} ~ '^https?://'`),
  ],
);

/**
 * One short feedback answer per attended registration. Only people who were checked in can leave it, so the numbers
 * describe the people who were in the room. Comments are visible to staff only.
 */
export const eventFeedback = pgTable(
  "event_feedback",
  {
    registrationId: uuid("registration_id")
      .primaryKey()
      .references(() => registrations.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    /** 1–5. */
    rating: smallint("rating").notNull(),
    /** Would recommend the next one to a friend. */
    wouldReturn: boolean("would_return").notNull(),
    comment: text("comment"),
    createdAt: createdAt(),
  },
  (t) => [
    index("event_feedback_event_idx").on(t.eventId),
    check("event_feedback_rating_range", sql`${t.rating} between 1 and 5`),
    check("event_feedback_comment_length", sql`char_length(${t.comment}) <= 1000`),
  ],
);

/** Something a member built. Shown on their public profile and in the showcase once published. */
export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    repoUrl: text("repo_url"),
    demoUrl: text("demo_url"),
    /** The event it was built at, if any (a hackathon, a study jam). */
    eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
    tech: text("tech").array().notNull().default(sql`'{}'::text[]`),
    isPublished: boolean("is_published").notNull().default(true),
    /** Staff can hide a project from the showcase without deleting it. */
    hiddenAt: tstz("hidden_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("projects_owner_idx").on(t.ownerId, t.createdAt),
    index("projects_showcase_idx").on(t.isPublished, t.createdAt),
    check("projects_title_length", sql`char_length(${t.title}) between 2 and 80`),
    check("projects_summary_length", sql`char_length(${t.summary}) between 10 and 280`),
    check("projects_links_https", sql`(${t.repoUrl} is null or ${t.repoUrl} ~ '^https://') and (${t.demoUrl} is null or ${t.demoUrl} ~ '^https://')`),
    check("projects_tech_count", sql`cardinality(${t.tech}) <= 8`),
  ],
);

/** A member ticking off a study-jam week (an agenda session) as done. Self-reported. */
export const sessionProgress = pgTable(
  "session_progress",
  {
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => eventSessions.id, { onDelete: "cascade" }),
    completedAt: tstz("completed_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.registrationId, t.sessionId] })],
);

/** Roles the core team is recruiting for, listed on /team. */
export const teamOpenings = pgTable(
  "team_openings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    domain: text("domain").notNull(),
    description: text("description").notNull(),
    /** Where to apply: a form link. Null means "talk to us at an event". */
    applyUrl: text("apply_url"),
    isOpen: boolean("is_open").notNull().default(true),
    closesAt: tstz("closes_at"),
    createdBy: text("created_by").references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    unique("team_openings_title_domain").on(t.title, t.domain),
    check("team_openings_domain_valid", sql`${t.domain} in ('leadership','tech','events','design','content','pr','ops')`),
    check("team_openings_description_length", sql`char_length(${t.description}) between 10 and 600`),
    check("team_openings_apply_https", sql`${t.applyUrl} is null or ${t.applyUrl} ~ '^https://'`),
  ],
);
