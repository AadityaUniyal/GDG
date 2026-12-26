ALTER TABLE "events" ADD COLUMN "interest_form_url" text;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "community_url" text;--> statement-breakpoint
ALTER TABLE "registrations" ADD COLUMN "form_done_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_interest_form_https" CHECK ("events"."interest_form_url" is null or "events"."interest_form_url" ~ '^https://');--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_community_https" CHECK ("events"."community_url" is null or "events"."community_url" ~ '^https://');