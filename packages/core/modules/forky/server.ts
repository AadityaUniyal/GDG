import "server-only";
import { sql } from "drizzle-orm";
import { forkyUsage } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { eventDayNumber, listEventDays, listHubSessions, listOpenedTasksPublic, listVisibleProjects, pickBanner, sessionState } from "@gdg/core/modules/hub";
import { toForkyFacts, type ForkyFacts } from "./facts";
import { toGeminiContents, type ForkyTurn } from "./messages";


// ── Facts ────────────────────────────────────────────────────────────────

export async function getForkyFacts(event: { id: string; slug: string; title: string; startsAt: Date; endsAt: Date }, now = new Date()): Promise<ForkyFacts> {
  const [sessions, tasks, projects, days] = await Promise.all([
    listHubSessions(db, event.id),
    listOpenedTasksPublic(db, event.id, now),
    listVisibleProjects(db, event.id),
    listEventDays(db, event.id),
  ]);
  const banner = pickBanner(days, event, now);
  return toForkyFacts({
    slug: event.slug,
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    now,
    day: eventDayNumber(event, now),
    banner: banner ? { stage: banner.stage ?? null, headline: banner.headline ?? null } : null,
    sessions: sessions.filter((s) => sessionState(s, now) !== "ended").map((s) => ({ title: s.title, startsAt: s.startsAt, endsAt: s.endsAt, state: sessionState(s, now) })),
    tasks,
    projects,
  });
}

// ── Configuration (environment variables, changed by a deploy like Byte's) ─────

const MODEL = process.env.FORKY_MODEL ?? "gemini-2.5-flash-lite";
const DAILY_CAP = Number(process.env.FORKY_DAILY_CAP ?? 200);

/** AI is opt-in: FORKY_AI=gemini plus a GEMINI_API_KEY. Without both, Forky answers from scripted replies. */
export const forkyAiEnabled = () => process.env.FORKY_AI === "gemini" && Boolean(process.env.GEMINI_API_KEY);

/** Non-secret settings for the Console's Forky page. The key itself is never returned. */
export function forkyConfig() {
  return {
    aiEnabled: forkyAiEnabled(),
    switchedOn: process.env.FORKY_AI === "gemini",
    hasKey: Boolean(process.env.GEMINI_API_KEY),
    model: MODEL,
    dailyCap: DAILY_CAP,
  };
}

// ── Gemini API (free tier key from Google AI Studio) ─────────────────────

/** Google refused for rate limits (the free tier allows a fixed number of requests per minute and per day). */
export class ForkyRateLimited extends Error {
  constructor() {
    super("Gemini free tier rate limit");
    this.name = "ForkyRateLimited";
  }
}

/** Streams Forky's reply as text chunks (server-sent events from streamGenerateContent) and reports token usage. */
export async function* streamForky(system: string, turns: ForkyTurn[], signal: AbortSignal, onUsage: (input: number, output: number) => void): AsyncGenerator<string> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: toGeminiContents(turns),
      generationConfig: { maxOutputTokens: 400, temperature: 0.4 },
    }),
    signal,
  });
  if (res.status === 429) throw new ForkyRateLimited();
  if (!res.ok || !res.body) throw new Error(`Gemini HTTP ${res.status}`);

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let usage = { input: 0, output: 0 };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const json = line.slice(5).trim();
      if (!json) continue;
      const chunk = JSON.parse(json) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };
      const text = chunk.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (text) yield text;
      if (chunk.usageMetadata) usage = { input: chunk.usageMetadata.promptTokenCount ?? usage.input, output: chunk.usageMetadata.candidatesTokenCount ?? usage.output };
    }
  }
  onUsage(usage.input, usage.output);
}

// ── Limits ───────────────────────────────────────────────────────────────

const dayKey = (now: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);

/** Atomically takes one AI call from today's allowance; false once FORKY_DAILY_CAP is reached. */
export async function reserveForkySlot(now = new Date()): Promise<boolean> {
  const rows = await db
    .insert(forkyUsage)
    .values({ day: dayKey(now), requests: 1 })
    .onConflictDoUpdate({
      target: forkyUsage.day,
      set: { requests: sql`${forkyUsage.requests} + 1` },
      setWhere: sql`${forkyUsage.requests} < ${DAILY_CAP}`,
    })
    .returning({ requests: forkyUsage.requests });
  return rows.length > 0;
}

export async function recordForkyTokens(input: number, output: number, now = new Date()) {
  await db
    .update(forkyUsage)
    .set({ inputTokens: sql`${forkyUsage.inputTokens} + ${input}`, outputTokens: sql`${forkyUsage.outputTokens} + ${output}` })
    .where(sql`${forkyUsage.day} = ${dayKey(now)}`);
}

export async function recordForkyLimited(now = new Date()) {
  await db
    .update(forkyUsage)
    .set({ limited: sql`${forkyUsage.limited} + 1` })
    .where(sql`${forkyUsage.day} = ${dayKey(now)}`);
}

/** The last `days` days (IST) of usage, oldest first, with empty days filled in. */
export async function forkyUsageDays(now: Date, days = 14) {
  const keys = Array.from({ length: days }, (_, i) => dayKey(new Date(now.getTime() - (days - 1 - i) * 86_400_000)));
  const rows = await db.select().from(forkyUsage).where(sql`${forkyUsage.day} >= ${keys[0]}`);
  const byDay = new Map(rows.map((r) => [r.day, r]));
  return keys.map((day) => {
    const r = byDay.get(day);
    return { day, requests: r?.requests ?? 0, inputTokens: r?.inputTokens ?? 0, outputTokens: r?.outputTokens ?? 0, limited: r?.limited ?? 0 };
  });
}
