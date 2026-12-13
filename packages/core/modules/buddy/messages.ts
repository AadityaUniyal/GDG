import type { Message } from "@aws-sdk/client-bedrock-runtime";

export type ChatTurn = { role: "user" | "assistant"; content: string };

/** Bedrock needs a conversation that starts with the user and alternates roles. */
export function toBedrockMessages(turns: ChatTurn[]): Message[] {
  const out: Message[] = [];
  for (const t of turns) {
    if (!out.length && t.role !== "user") continue;
    const last = out.at(-1);
    if (last && last.role === t.role) last.content!.push({ text: t.content });
    else out.push({ role: t.role, content: [{ text: t.content }] });
  }
  return out;
}

/**
 * Per-visitor limit: a sliding window kept in memory. Best effort (each server instance has its
 * own map), which is fine because the daily cap in server.ts is the hard ceiling.
 */
const hits = new Map<string, number[]>();
const PER_MINUTE = 8;
const PER_HOUR = 40;

export function allowVisitor(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 3_600_000);
  const lastMinute = recent.filter((t) => now - t < 60_000).length;
  if (lastMinute >= PER_MINUTE || recent.length >= PER_HOUR) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5_000) hits.delete(hits.keys().next().value!);
  return true;
}
