/** Announcements and volunteer tasks. Owned by: modules/announcements, modules/tasks. */
import { sql } from "drizzle-orm";
import { boolean, check, index, pgEnum, pgTable, smallint, text, uuid } from "drizzle-orm/pg-core";
import { createdAt, tstz, updatedAt } from "./_columns";
import { users } from "./auth";
import { events } from "./events";

export const audienceEnum = pgEnum("announcement_audience", ["everyone", "staff"]);
export type Audience = (typeof audienceEnum.enumValues)[number];

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    audience: audienceEnum("audience").notNull().default("everyone"),
    /** Visual tone in the member app: info, celebrate, reminder or urgent (colours follow the Launchpad roles). */
    tone: text("tone").notNull().default("info"),
    /** Null = chapter-wide. Set = shown only inside that event's hub. */
    eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
    pinned: boolean("pinned").notNull().default(false),
    /** Null while a draft. */
    publishedAt: tstz("published_at"),
    expiresAt: tstz("expires_at"),
    createdBy: text("created_by").references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("announcements_published_idx").on(t.publishedAt),
    index("announcements_event_idx").on(t.eventId, t.publishedAt),
    check("announcements_tone_valid", sql`${t.tone} in ('info','celebrate','reminder','urgent')`),
    check("announcements_title_length", sql`char_length(${t.title}) between 3 and 120`),
    check("announcements_body_length", sql`char_length(${t.body}) <= 2000`),
  ],
);

export const taskStatusEnum = pgEnum("task_status", ["todo", "doing", "done"]);
export type TaskStatus = (typeof taskStatusEnum.enumValues)[number];

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    status: taskStatusEnum("status").notNull().default("todo"),
    /** 1 = high, 2 = normal, 3 = low. */
    priority: smallint("priority").notNull().default(2),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
    assigneeId: text("assignee_id").references(() => users.id, { onDelete: "set null" }),
    dueAt: tstz("due_at"),
    createdBy: text("created_by").references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("tasks_status_idx").on(t.status, t.priority),
    check("tasks_priority_range", sql`${t.priority} between 1 and 3`),
    check("tasks_title_length", sql`char_length(${t.title}) between 2 and 140`),
  ],
);
