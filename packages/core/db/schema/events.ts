/** Events, agenda and speakers. Owned by: modules/events. */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, tstz, updatedAt } from "./_columns";
import { users } from "./auth";
import { DEFAULT_EVENT_FEATURES, DEFAULT_EVENT_THEME, type EventFeatures, type EventTheme } from "./event-settings";

export const eventStatusEnum = pgEnum("event_status", [
  "draft",
  "published",
  "registration_open",
  "registration_closed",
  "completed",
  "cancelled",
]);
export type EventStatus = (typeof eventStatusEnum.enumValues)[number];

export const eventKindEnum = pgEnum("event_kind", [
  "workshop",
  "talk",
  "hackathon",
  "study_jam",
  "meetup",
  "social",
  "devfest",
]);
export type EventKind = (typeof eventKindEnum.enumValues)[number];

export const eventLevelEnum = pgEnum("event_level", ["beginner", "intermediate", "advanced"]);
export type EventLevel = (typeof eventLevelEnum.enumValues)[number];

/** One question on an event's registration form, stored in `events.registration_form`. */
export type FormQuestion = {
  id: string;
  label: string;
  type: "text" | "textarea" | "select" | "checkbox" | "url";
  required: boolean;
  options?: string[];
};

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    bodyMd: text("body_md").notNull().default(""),
    kind: eventKindEnum("kind").notNull(),
    status: eventStatusEnum("status").notNull().default("draft"),
    startsAt: tstz("starts_at").notNull(),
    endsAt: tstz("ends_at").notNull(),
    timezone: text("timezone").notNull().default("Asia/Kolkata"),
    venue: text("venue"),
    isOnline: boolean("is_online").notNull().default(false),
    /** Shown only to confirmed registrants. */
    meetingUrl: text("meeting_url"),
    coverImageKey: text("cover_image_key"),
    /** null = unlimited. */
    capacity: integer("capacity"),
    /** Denormalised seat counter, changed only inside registration transactions (DESIGN.md §9.1). */
    confirmedCount: integer("confirmed_count").notNull().default(0),
    waitlistEnabled: boolean("waitlist_enabled").notNull().default(true),
    registrationOpensAt: tstz("registration_opens_at"),
    registrationClosesAt: tstz("registration_closes_at"),
    registrationForm: jsonb("registration_form").$type<FormQuestion[]>().notNull().default([]),
    teamMin: smallint("team_min"),
    teamMax: smallint("team_max"),
    /** e.g. the event's page on the official GDG community platform. */
    externalUrl: text("external_url"),
    /**
     * Step 1 of registering: the organisers' interest form (e.g. a Google Form that leads into the event's WhatsApp
     * group). Public. Nothing from the form is stored here; portal registration (step 2) asks people to confirm it.
     */
    interestFormUrl: text("interest_form_url"),
    /** The event's community group (e.g. WhatsApp). Shown only to people with a confirmed pass, never publicly. */
    communityUrl: text("community_url"),
    /** Who it's pitched at; null = everyone. Drives the events filter. */
    level: eventLevelEnum("level"),
    /** Short topic tags (e.g. "Flutter", "Gemini API") for filtering. */
    topics: text("topics").array().notNull().default(sql`'{}'::text[]`),
    /** "Before you come" checklist: one item per line. */
    prepMd: text("prep_md").notNull().default(""),
    /** Look: colour family, banner template, emoji. See `EventTheme`. */
    theme: jsonb("theme").$type<EventTheme>().notNull().default(DEFAULT_EVENT_THEME),
    /** Hub modules switched on for this event. See `EventFeatures`. */
    features: jsonb("features").$type<EventFeatures>().notNull().default(DEFAULT_EVENT_FEATURES),
    publishedAt: tstz("published_at"),
    createdBy: text("created_by").references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("events_listing_idx").on(t.status, t.startsAt),
    check("events_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("events_summary_length", sql`char_length(${t.summary}) <= 280`),
    check("events_time_order", sql`${t.endsAt} > ${t.startsAt}`),
    check("events_capacity_positive", sql`${t.capacity} is null or ${t.capacity} > 0`),
    check("events_confirmed_nonnegative", sql`${t.confirmedCount} >= 0`),
    // Last line of defence against overselling: the DB refuses it even if app code is wrong.
    check("events_not_oversold", sql`${t.capacity} is null or ${t.confirmedCount} <= ${t.capacity}`),
    check("events_topics_count", sql`cardinality(${t.topics}) <= 6`),
    check("events_interest_form_https", sql`${t.interestFormUrl} is null or ${t.interestFormUrl} ~ '^https://'`),
    check("events_community_https", sql`${t.communityUrl} is null or ${t.communityUrl} ~ '^https://'`),
    check(
      "events_team_size",
      sql`${t.teamMin} is null or ${t.teamMax} is null or ${t.teamMin} <= ${t.teamMax}`,
    ),
  ],
);

export const speakers = pgTable("speakers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  title: text("title"),
  org: text("org"),
  bio: text("bio"),
  photoKey: text("photo_key"),
  links: jsonb("links").$type<Record<string, string>>().notNull().default({}),
  userId: text("user_id").references(() => users.id),
});

/** Agenda items. Named `event_sessions` to avoid confusion with auth sessions. */
export const eventSessions = pgTable(
  "event_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    room: text("room"),
    startsAt: tstz("starts_at").notNull(),
    endsAt: tstz("ends_at").notNull(),
    /** This session's own meeting link (any https provider: Meet, Zoom, Teams…); null = use the event's link. */
    meetUrl: text("meet_url"),
    recordingUrl: text("recording_url"),
    /** Organiser override: true = live now, false = not live, null = go by the times. */
    liveOverride: boolean("live_override"),
  },
  (t) => [
    index("event_sessions_event_idx").on(t.eventId, t.startsAt),
    check("event_sessions_time_order", sql`${t.endsAt} > ${t.startsAt}`),
    check(
      "event_sessions_meet_url",
      sql`${t.meetUrl} is null or (${t.meetUrl} ~ '^https://[^[:space:]]+$' and char_length(${t.meetUrl}) <= 500)`,
    ),
    check(
      "event_sessions_recording_url",
      sql`${t.recordingUrl} is null or (${t.recordingUrl} ~ '^https://' and char_length(${t.recordingUrl}) <= 2000)`,
    ),
  ],
);

export const sessionSpeakers = pgTable(
  "session_speakers",
  {
    sessionId: uuid("session_id")
      .notNull()
      .references(() => eventSessions.id, { onDelete: "cascade" }),
    speakerId: uuid("speaker_id")
      .notNull()
      .references(() => speakers.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.speakerId] })],
);
