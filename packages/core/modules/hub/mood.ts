import type { PixelMood, SubmissionStatus } from "@gdg/core/db/schema";

/**
 * Forky's mood from what is true for this participant right now (board "ZERO2PR · Hub elements", 02 moods). The
 * organiser's day world (the banner's mood) is the default; these states win over it, highest first:
 * ci-failed > stuck > listening > pr-opened > celebrate > climbing > sleepy (before the event, or 11 pm to 6 am IST).
 *
 * Moods the hub has no signal for yet (reading: opened a project; typing: started a draft) come only from the day world.
 */
export type MoodSignals = {
  now: Date;
  event: { startsAt: Date; endsAt: Date };
  /** The participant's tasks that are open now (opened, not past due). */
  tasks: { dueAt: Date | null; status: SubmissionStatus | null }[];
  sessionLive: boolean;
  /** Places moved up the board since yesterday; null when not on the board. */
  climbed: number | null;
  /** The newest points row, to celebrate points that landed in the last day once. */
  latestPoints: { id: string; delta: number; createdAt: Date } | null;
  dayMood: PixelMood | null;
};

export type ForkyState = { mood: PixelMood; /** Set for one-off moments, so each plays once per visit. */ momentKey?: string; why: string };

const DAY_MS = 86_400_000;
const NIGHT_FROM = 23; // 11 pm IST (board 02: sleepy after 11 pm)
const NIGHT_TO = 6;

function istHour(at: Date) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(at));
}

export function forkyMood(s: MoodSignals): ForkyState {
  const t = s.now.getTime();
  if (s.tasks.some((k) => k.status === "changes_requested")) return { mood: "ci-failed", momentKey: "ci-failed", why: "a mentor asked for changes" };
  if (s.tasks.some((k) => !k.status && k.dueAt && k.dueAt.getTime() - t < DAY_MS)) return { mood: "stuck", why: "a task is due within a day" };
  if (s.sessionLive) return { mood: "listening", why: "a session is live" };
  if (s.tasks.some((k) => k.status === "pending")) return { mood: "pr-opened", why: "your work is waiting for review" };
  const p = s.latestPoints;
  if (p && p.delta > 0 && t - p.createdAt.getTime() < DAY_MS) return { mood: "celebrate", momentKey: `points-${p.id}`, why: "points landed" };
  if (s.climbed && s.climbed > 0) return { mood: "climbing", why: "you moved up the board" };
  const hour = istHour(s.now);
  if (t < s.event.startsAt.getTime() || hour >= NIGHT_FROM || hour < NIGHT_TO) return { mood: "sleepy", why: "it's quiet for now" };
  return { mood: s.dayMood ?? "happy", why: "today's mood" };
}
