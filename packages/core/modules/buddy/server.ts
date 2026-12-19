import "server-only";
import { ConverseStreamCommand, BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { awsCredentialsProvider } from "@vercel/oidc-aws-credentials-provider";
import { sql } from "drizzle-orm";
import { botUsage } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { getPastEvents, getSeats, getUpcomingEvents } from "@gdg/core/modules/events";
import { getCurrentTeam } from "@gdg/core/modules/members";
import { toBuddyEvent, todayIst, type BuddyFacts } from "./facts";
import { toBedrockMessages, type ChatTurn } from "./messages";

// ── Facts ────────────────────────────────────────────────────────────────

export async function getBuddyFacts(now = new Date()): Promise<BuddyFacts> {
  const [upcoming, past, team] = await Promise.all([getUpcomingEvents(8), getPastEvents(6), getCurrentTeam()]);
  // The event list is cached for minutes; seat counts change with every registration, so read those
  // live (getSeats is cached for seconds) or Byte says "12 seats left" about a full event.
  const seats = await Promise.all(upcoming.map((e) => getSeats(e.id).catch(() => null)));
  return {
    today: todayIst(now),
    upcoming: upcoming.map((e, i) => toBuddyEvent({ ...e, ...(seats[i] ?? {}) }, now)),
    past: past.map((e) => {
      const b = toBuddyEvent(e, now);
      return { title: b.title, slug: b.slug, kind: b.kind, when: b.when };
    }),
    organizers: team.members.filter((m) => m.domain === "leadership").map((m) => ({ name: m.name, title: m.title })),
  };
}

// ── AI (Amazon Bedrock) ──────────────────────────────────────────────────

/** AI is opt-in: BUDDY_AI=bedrock. Without it the bot answers from scripted replies. */
export const aiEnabled = () => process.env.BUDDY_AI === "bedrock";

const MODEL_ID = process.env.BUDDY_MODEL_ID ?? "apac.amazon.nova-lite-v1:0";
const REGION = process.env.BUDDY_AWS_REGION ?? "ap-south-1";

let client: BedrockRuntimeClient | undefined;
function bedrock() {
  // On Vercel, AWS_ROLE_ARN switches to short-lived credentials from Vercel's OIDC token
  // (no long-lived keys stored anywhere). Locally, the default AWS credential chain is used.
  client ??= new BedrockRuntimeClient({
    region: REGION,
    ...(process.env.AWS_ROLE_ARN && process.env.VERCEL ? { credentials: awsCredentialsProvider({ roleArn: process.env.AWS_ROLE_ARN, roleSessionName: "gdg-portal-buddy", clientConfig: { region: REGION } }) } : {}),
  });
  return client;
}

/** Streams the model's reply as text chunks and reports token usage at the end. */
export async function* streamReply(
  system: string,
  turns: ChatTurn[],
  signal: AbortSignal,
  onUsage: (input: number, output: number) => void,
): AsyncGenerator<string> {
  const res = await bedrock().send(
    new ConverseStreamCommand({
      modelId: MODEL_ID,
      system: [{ text: system }],
      messages: toBedrockMessages(turns),
      inferenceConfig: { maxTokens: 400, temperature: 0.4 },
    }),
    { abortSignal: signal },
  );
  for await (const ev of res.stream ?? []) {
    const text = ev.contentBlockDelta?.delta?.text;
    if (text) yield text;
    const usage = ev.metadata?.usage;
    if (usage) onUsage(usage.inputTokens ?? 0, usage.outputTokens ?? 0);
  }
}

// ── Limits ───────────────────────────────────────────────────────────────

const DAILY_CAP = Number(process.env.BUDDY_DAILY_CAP ?? 300);

/** Non-secret settings, for the Console's Byte control room. */
export function buddyConfig() {
  return { aiEnabled: aiEnabled(), modelId: MODEL_ID, region: REGION, dailyCap: DAILY_CAP, usesVercelOidc: Boolean(process.env.AWS_ROLE_ARN) };
}
const dayKey = (now: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);

/**
 * Atomically takes one AI call from today's budget. Returns false once the cap is reached, so a
 * traffic spike (or abuse) can never run up the AWS bill past BUDDY_DAILY_CAP calls a day.
 */
export async function reserveDailySlot(now = new Date()): Promise<boolean> {
  const day = dayKey(now);
  const rows = await db
    .insert(botUsage)
    .values({ day, requests: 1 })
    .onConflictDoUpdate({
      target: botUsage.day,
      set: { requests: sql`${botUsage.requests} + 1` },
      setWhere: sql`${botUsage.requests} < ${DAILY_CAP}`,
    })
    .returning({ requests: botUsage.requests });
  return rows.length > 0;
}

export async function recordTokens(input: number, output: number, now = new Date()) {
  await db
    .update(botUsage)
    .set({ inputTokens: sql`${botUsage.inputTokens} + ${input}`, outputTokens: sql`${botUsage.outputTokens} + ${output}` })
    .where(sql`${botUsage.day} = ${dayKey(now)}`);
}
