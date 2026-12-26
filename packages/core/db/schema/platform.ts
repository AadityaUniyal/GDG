/** Cross-cutting platform tables: transactional outbox and audit log. Owned by: lib/outbox, lib/audit. */
import { sql } from "drizzle-orm";
import { bigserial, check, index, integer, jsonb, pgTable, text } from "drizzle-orm/pg-core";
import { createdAt, tstz } from "./_columns";
import { users } from "./auth";

export const outbox = pgTable(
  "outbox",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    topic: text("topic").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    /** Protects against enqueueing the same side effect twice. */
    dedupeKey: text("dedupe_key").unique(),
    status: text("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    runAfter: tstz("run_after").notNull().defaultNow(),
    lockedUntil: tstz("locked_until"),
    lastError: text("last_error"),
    createdAt: createdAt(),
  },
  (t) => [
    index("outbox_ready_idx").on(t.runAfter).where(sql`${t.status} = 'pending'`),
    check("outbox_status_valid", sql`${t.status} in ('pending','processing','done','dead')`),
  ],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorId: text("actor_id").references(() => users.id),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    ip: text("ip"),
    userAgent: text("user_agent"),
    at: tstz("at").notNull().defaultNow(),
  },
  (t) => [index("audit_entity_idx").on(t.entity, t.entityId, t.at)],
);

/**
 * One row per day (IST) counting buddy-bot AI calls. The route increments it atomically and
 * refuses AI once the daily cap is hit, because AWS's kill switch does not stop Bedrock.
 */
export const botUsage = pgTable("bot_usage", {
  day: text("day").primaryKey(),
  requests: integer("requests").notNull().default(0),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
});

/**
 * One row per day (IST) counting Forky's AI calls (the event hub mascot, on the Gemini API free tier). Same idea as
 * bot_usage: the route takes a slot atomically and answers from a script once the daily cap is hit. `limited` counts
 * answers Google refused (free-tier rate limit), so the Console shows when the cap is set too high.
 */
export const forkyUsage = pgTable("forky_usage", {
  day: text("day").primaryKey(),
  requests: integer("requests").notNull().default(0),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  limited: integer("limited").notNull().default(0),
});
