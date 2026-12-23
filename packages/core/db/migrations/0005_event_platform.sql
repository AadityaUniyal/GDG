CREATE TYPE "public"."points_source" AS ENUM('submission', 'manual');--> statement-breakpoint
CREATE TYPE "public"."submission_status" AS ENUM('pending', 'accepted', 'rejected');--> statement-breakpoint
CREATE TABLE "challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"title" text NOT NULL,
	"body_md" text DEFAULT '' NOT NULL,
	"points" integer NOT NULL,
	"opens_at" timestamp with time zone,
	"due_at" timestamp with time zone,
	"accepts" text[] DEFAULT '{link}'::text[] NOT NULL,
	"file_kinds" text[] DEFAULT '{}'::text[] NOT NULL,
	"auto_accept" boolean DEFAULT false NOT NULL,
	"max_attempts" smallint DEFAULT 1 NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "challenges_title_length" CHECK (char_length("challenges"."title") between 3 and 120),
	CONSTRAINT "challenges_body_length" CHECK (char_length("challenges"."body_md") <= 20000),
	CONSTRAINT "challenges_points_range" CHECK ("challenges"."points" between 0 and 10000),
	CONSTRAINT "challenges_due_after_open" CHECK ("challenges"."due_at" is null or "challenges"."opens_at" is null or "challenges"."due_at" > "challenges"."opens_at"),
	CONSTRAINT "challenges_accepts_valid" CHECK (cardinality("challenges"."accepts") between 1 and 3 and "challenges"."accepts" <@ array['link','text','file']::text[]),
	CONSTRAINT "challenges_file_kinds_valid" CHECK ("challenges"."file_kinds" <@ array['image','pdf']::text[]),
	CONSTRAINT "challenges_file_kinds_needed" CHECK (not ('file' = any("challenges"."accepts")) or cardinality("challenges"."file_kinds") >= 1),
	CONSTRAINT "challenges_attempts_range" CHECK ("challenges"."max_attempts" between 1 and 20)
);
--> statement-breakpoint
CREATE TABLE "points_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"delta" integer NOT NULL,
	"reason" text NOT NULL,
	"source" "points_source" NOT NULL,
	"source_id" uuid,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "points_ledger_one_per_source" UNIQUE("source","source_id"),
	CONSTRAINT "points_ledger_delta_range" CHECK ("points_ledger"."delta" between -10000 and 10000),
	CONSTRAINT "points_ledger_reason_length" CHECK (char_length("points_ledger"."reason") between 1 and 200),
	CONSTRAINT "points_ledger_source_id" CHECK (("points_ledger"."source" = 'manual') = ("points_ledger"."source_id" is null))
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"challenge_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"url" text,
	"text" text,
	"file_key" text,
	"file_type" text,
	"file_bytes" integer,
	"status" "submission_status" DEFAULT 'pending' NOT NULL,
	"awarded" integer,
	"attempts" smallint DEFAULT 1 NOT NULL,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submissions_one_per_user" UNIQUE("challenge_id","user_id"),
	CONSTRAINT "submissions_has_content" CHECK ("submissions"."url" is not null or "submissions"."text" is not null or "submissions"."file_key" is not null),
	CONSTRAINT "submissions_url_https" CHECK ("submissions"."url" is null or "submissions"."url" ~ '^https://'),
	CONSTRAINT "submissions_url_length" CHECK ("submissions"."url" is null or char_length("submissions"."url") <= 2000),
	CONSTRAINT "submissions_text_length" CHECK ("submissions"."text" is null or char_length("submissions"."text") <= 5000),
	CONSTRAINT "submissions_file_complete" CHECK (("submissions"."file_key" is null) = ("submissions"."file_type" is null) and ("submissions"."file_key" is null) = ("submissions"."file_bytes" is null)),
	CONSTRAINT "submissions_file_size" CHECK ("submissions"."file_bytes" is null or "submissions"."file_bytes" between 1 and 2097152),
	CONSTRAINT "submissions_awarded_when_accepted" CHECK (("submissions"."status" = 'accepted') = ("submissions"."awarded" is not null)),
	CONSTRAINT "submissions_awarded_range" CHECK ("submissions"."awarded" is null or "submissions"."awarded" between 0 and 10000),
	CONSTRAINT "submissions_note_length" CHECK ("submissions"."review_note" is null or char_length("submissions"."review_note") <= 500),
	CONSTRAINT "submissions_attempts_positive" CHECK ("submissions"."attempts" >= 1)
);
--> statement-breakpoint
ALTER TABLE "announcements" DROP CONSTRAINT "announcements_tone_valid";--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "theme" jsonb DEFAULT '{"colour":"blue","banner":"upcoming","emoji":"","bannerImageUrl":null}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "features" jsonb DEFAULT '{"challenges":false,"leaderboard":false,"leaderboardVisibility":"public","leaderboardFrozen":false,"announcements":true,"agenda":true,"resources":true}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "event_id" uuid;--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "points_ledger" ADD CONSTRAINT "points_ledger_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "points_ledger" ADD CONSTRAINT "points_ledger_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "points_ledger" ADD CONSTRAINT "points_ledger_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_challenge_id_challenges_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "challenges_event_idx" ON "challenges" USING btree ("event_id","opens_at");--> statement-breakpoint
CREATE INDEX "points_ledger_board_idx" ON "points_ledger" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE INDEX "submissions_review_idx" ON "submissions" USING btree ("challenge_id","status");--> statement-breakpoint
CREATE INDEX "submissions_user_idx" ON "submissions" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "announcements_event_idx" ON "announcements" USING btree ("event_id","published_at");--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_tone_valid" CHECK ("announcements"."tone" in ('info','celebrate','reminder','urgent'));