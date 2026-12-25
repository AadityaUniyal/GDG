/** Member profiles, roles and core-team history. Owned by: modules/members. */
import { sql } from "drizzle-orm";
import { boolean, check, pgEnum, pgTable, primaryKey, smallint, text, unique, uuid } from "drizzle-orm/pg-core";
import { tstz, updatedAt } from "./_columns";
import { users } from "./auth";

export const profiles = pgTable(
  "profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    handle: text("handle").unique(),
    program: text("program"),
    gradYear: smallint("grad_year"),
    /** Roll number. Optional PII, never shown publicly. */
    universityId: text("university_id"),
    bio: text("bio"),
    githubUrl: text("github_url"),
    linkedinUrl: text("linkedin_url"),
    websiteUrl: text("website_url"),
    isPublic: boolean("is_public").notNull().default(false),
    /** Up to 10 short skill tags, shown on the public profile and used by the teammate finder. */
    skills: text("skills").array().notNull().default(sql`'{}'::text[]`),
    /**
     * Anyone with the link can see /u/<handle> (name, bio, links, skills, badges, projects). Separate from isPublic,
     * which only ever promised visibility to other members. Off by default; needs a handle.
     */
    webProfile: boolean("web_profile").notNull().default(false),
    /** Listed in the hackathon teammate finder. Off by default. */
    openToTeam: boolean("open_to_team").notNull().default(false),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("profiles_handle_format", sql`${t.handle} ~ '^[a-z0-9][a-z0-9-]{1,38}$'`),
    check("profiles_grad_year_range", sql`${t.gradYear} between 2000 and 2100`),
    check("profiles_bio_length", sql`char_length(${t.bio}) <= 500`),
    check("profiles_skills_count", sql`cardinality(${t.skills}) <= 10`),
  ],
);

export const roleEnum = pgEnum("role", ["member", "volunteer", "core", "event_head", "lead", "faculty", "admin"]);
export type Role = (typeof roleEnum.enumValues)[number];

export const userRoles = pgTable(
  "user_roles",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: roleEnum("role").notNull(),
    grantedBy: text("granted_by").references(() => users.id),
    grantedAt: tstz("granted_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);

/** Core-team history: powers /team and past-team pages, survives graduation. */
export const tenures = pgTable(
  "tenures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    domain: text("domain").notNull(),
    /** Academic term, e.g. "2026-27". */
    term: text("term").notNull(),
    sortOrder: smallint("sort_order").notNull().default(0),
  },
  (t) => [
    unique("tenures_user_term_title").on(t.userId, t.term, t.title),
    check("tenures_term_format", sql`${t.term} ~ '^[0-9]{4}-[0-9]{2}$'`),
    check(
      "tenures_domain_valid",
      sql`${t.domain} in ('leadership','tech','events','design','content','pr','ops','faculty')`,
    ),
  ],
);
