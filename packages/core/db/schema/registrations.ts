/** Registrations, hackathon teams and certificates. Owned by: modules/registrations, modules/certificates. */
import { sql } from "drizzle-orm";
import { check, index, jsonb, pgEnum, pgTable, text, unique, uuid } from "drizzle-orm/pg-core";
import { createdAt, tstz, updatedAt } from "./_columns";
import { users } from "./auth";
import { events } from "./events";

export const registrationStatusEnum = pgEnum("registration_status", ["confirmed", "waitlisted", "cancelled"]);
export type RegistrationStatus = (typeof registrationStatusEnum.enumValues)[number];

export const hackTeams = pgTable(
  "hack_teams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    inviteCode: text("invite_code").notNull().unique(),
    captainId: text("captain_id")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [unique("hack_teams_event_name").on(t.eventId, t.name)],
);

export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    status: registrationStatusEnum("status").notNull(),
    answers: jsonb("answers").$type<Record<string, string | boolean>>().notNull().default({}),
    teamId: uuid("team_id").references(() => hackTeams.id),
    /** 128-bit random code encoded in the ticket QR (DESIGN.md §8.3). */
    ticketCode: text("ticket_code").notNull().unique(),
    checkedInAt: tstz("checked_in_at"),
    checkedInBy: text("checked_in_by").references(() => users.id),
    /** Where the registrant came from (utm/source) for funnel analytics. */
    source: text("source"),
    /**
     * When the person confirmed, while registering on the portal, that they filled the event's interest form
     * (events.interest_form_url). Their own statement; the form's answers are never stored. Null = not asked.
     */
    formDoneAt: tstz("form_done_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Idempotency: one registration per user per event. Retries and double-clicks collapse here.
    unique("registrations_event_user").on(t.eventId, t.userId),
    index("registrations_event_status_idx").on(t.eventId, t.status, t.createdAt),
    index("registrations_user_idx").on(t.userId, t.createdAt),
    check("registrations_checkin_requires_confirmed", sql`${t.checkedInAt} is null or ${t.status} = 'confirmed'`),
  ],
);

export const certificates = pgTable(
  "certificates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    registrationId: uuid("registration_id")
      .notNull()
      .unique()
      .references(() => registrations.id),
    verifyCode: text("verify_code").notNull().unique(),
    kind: text("kind").notNull(),
    pdfKey: text("pdf_key"),
    issuedAt: tstz("issued_at").notNull().defaultNow(),
    revokedAt: tstz("revoked_at"),
    revokedReason: text("revoked_reason"),
  },
  (t) => [
    check(
      "certificates_kind_valid",
      sql`${t.kind} in ('participation','winner','speaker','volunteer','organizer')`,
    ),
  ],
);
