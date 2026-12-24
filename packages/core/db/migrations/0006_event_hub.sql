CREATE TYPE "public"."attendance_by" AS ENUM('self', 'organiser');--> statement-breakpoint
CREATE TYPE "public"."event_staff_role" AS ENUM('organiser', 'mentor');--> statement-breakpoint
ALTER TYPE "public"."points_source" ADD VALUE 'attendance';--> statement-breakpoint
ALTER TYPE "public"."submission_status" ADD VALUE 'changes_requested';--> statement-breakpoint
CREATE TABLE "event_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"slot" text DEFAULT 'day' NOT NULL,
	"day" date,
	"stage" text NOT NULL,
	"headline" text NOT NULL,
	"body_md" text DEFAULT '' NOT NULL,
	"mood" text DEFAULT 'happy' NOT NULL,
	"colour" text DEFAULT 'green' NOT NULL,
	"cta_label" text,
	"cta_target" text,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_days_one_per_slot" UNIQUE NULLS NOT DISTINCT("event_id","slot","day"),
	CONSTRAINT "event_days_slot_valid" CHECK ("event_days"."slot" in ('before','day','after')),
	CONSTRAINT "event_days_day_matches_slot" CHECK (("event_days"."slot" = 'day') = ("event_days"."day" is not null)),
	CONSTRAINT "event_days_stage_length" CHECK (char_length("event_days"."stage") between 1 and 40),
	CONSTRAINT "event_days_headline_length" CHECK (char_length("event_days"."headline") between 1 and 140),
	CONSTRAINT "event_days_body_length" CHECK (char_length("event_days"."body_md") <= 2000),
	CONSTRAINT "event_days_mood_valid" CHECK ("event_days"."mood" in ('happy','stuck','reading','ci-failed','pr-opened','listening','typing','climbing','sleepy','celebrate')),
	CONSTRAINT "event_days_colour_valid" CHECK ("event_days"."colour" in ('blue','green','yellow','red')),
	CONSTRAINT "event_days_cta_complete" CHECK (("event_days"."cta_label" is null) = ("event_days"."cta_target" is null) and ("event_days"."cta_label" is null or char_length("event_days"."cta_label") between 1 and 40)),
	CONSTRAINT "event_days_cta_target" CHECK ("event_days"."cta_target" is null or "event_days"."cta_target" ~ '^(https://|task:|session:)' and char_length("event_days"."cta_target") <= 500)
);
--> statement-breakpoint
CREATE TABLE "event_projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"repo" text NOT NULL,
	"notes_md" text DEFAULT '' NOT NULL,
	"setup_md" text DEFAULT '' NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"difficulty" text,
	"issue_label" text DEFAULT 'good first issue' NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"github" jsonb,
	"fetched_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_projects_one_per_repo" UNIQUE("event_id","repo"),
	CONSTRAINT "event_projects_repo_format" CHECK ("event_projects"."repo" ~ '^[a-z0-9-]{1,39}/[a-z0-9._-]{1,100}$'),
	CONSTRAINT "event_projects_notes_length" CHECK (char_length("event_projects"."notes_md") <= 5000 and char_length("event_projects"."setup_md") <= 5000),
	CONSTRAINT "event_projects_tags_count" CHECK (cardinality("event_projects"."tags") <= 8),
	CONSTRAINT "event_projects_difficulty_valid" CHECK ("event_projects"."difficulty" is null or "event_projects"."difficulty" in ('beginner','intermediate','advanced')),
	CONSTRAINT "event_projects_label_length" CHECK (char_length("event_projects"."issue_label") between 1 and 50)
);
--> statement-breakpoint
CREATE TABLE "event_staff" (
	"event_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" "event_staff_role" NOT NULL,
	"granted_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_staff_event_id_user_id_pk" PRIMARY KEY("event_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "session_attendance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"registration_id" uuid NOT NULL,
	"by" "attendance_by" DEFAULT 'self' NOT NULL,
	"marked_by" text,
	"marked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_attendance_once" UNIQUE("session_id","registration_id")
);
--> statement-breakpoint
ALTER TABLE "events" ALTER COLUMN "theme" SET DEFAULT '{"colour":"blue","banner":"upcoming","emoji":"","bannerImageUrl":null,"skin":"gdg"}'::jsonb;--> statement-breakpoint
ALTER TABLE "events" ALTER COLUMN "features" SET DEFAULT '{"challenges":false,"leaderboard":false,"leaderboardVisibility":"public","leaderboardFrozen":false,"announcements":true,"agenda":true,"resources":true,"hub":false,"projects":false,"attendancePoints":0,"leaderboardFrozenAt":null}'::jsonb;--> statement-breakpoint
ALTER TABLE "event_sessions" ADD COLUMN "meet_url" text;--> statement-breakpoint
ALTER TABLE "event_sessions" ADD COLUMN "recording_url" text;--> statement-breakpoint
ALTER TABLE "event_sessions" ADD COLUMN "live_override" boolean;--> statement-breakpoint
ALTER TABLE "challenges" ADD COLUMN "kind" text DEFAULT 'report' NOT NULL;--> statement-breakpoint
ALTER TABLE "challenges" ADD COLUMN "project_id" uuid;--> statement-breakpoint
ALTER TABLE "challenges" ADD COLUMN "verify" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "meta" jsonb;--> statement-breakpoint
ALTER TABLE "event_days" ADD CONSTRAINT "event_days_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_days" ADD CONSTRAINT "event_days_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_projects" ADD CONSTRAINT "event_projects_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_projects" ADD CONSTRAINT "event_projects_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_staff" ADD CONSTRAINT "event_staff_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_staff" ADD CONSTRAINT "event_staff_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_staff" ADD CONSTRAINT "event_staff_granted_by_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_attendance" ADD CONSTRAINT "session_attendance_session_id_event_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."event_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_attendance" ADD CONSTRAINT "session_attendance_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_attendance" ADD CONSTRAINT "session_attendance_marked_by_users_id_fk" FOREIGN KEY ("marked_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_projects_event_idx" ON "event_projects" USING btree ("event_id","sort_order");--> statement-breakpoint
CREATE INDEX "event_staff_user_idx" ON "event_staff" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_attendance_registration_idx" ON "session_attendance" USING btree ("registration_id");--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_project_id_event_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."event_projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_sessions" ADD CONSTRAINT "event_sessions_meet_url" CHECK ("event_sessions"."meet_url" is null or ("event_sessions"."meet_url" ~ '^https://meet[.]google[.]com/[a-z0-9-]+$' and char_length("event_sessions"."meet_url") <= 100));--> statement-breakpoint
ALTER TABLE "event_sessions" ADD CONSTRAINT "event_sessions_recording_url" CHECK ("event_sessions"."recording_url" is null or ("event_sessions"."recording_url" ~ '^https://' and char_length("event_sessions"."recording_url") <= 2000));--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_kind_valid" CHECK ("challenges"."kind" in ('report','contribution','quest','showcase'));--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_verify_valid" CHECK ("challenges"."verify" in ('none','github_pr','github_quest'));