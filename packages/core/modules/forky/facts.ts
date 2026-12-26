/**
 * What Forky (the event hub mascot) may talk about: one event's public hub facts, already formatted. Nothing about the
 * person asking is in here: on the Gemini free tier Google may use what we send, so only event facts go to the model.
 */
export type ForkyFacts = {
  base: string; // "/e/zero2pr"
  title: string;
  dates: string;
  now: string; // "Sat, 26 Dec 2026, 2:00 pm IST"
  day: string | null; // "Day 5 of 8"
  banner: { stage: string | null; headline: string | null } | null;
  sessions: { title: string; when: string; state: string }[];
  tasks: { id: string; title: string; kind: string; points: number; due: string | null; open: boolean }[];
  projects: { id: string; repo: string; difficulty: string | null; language: string | null; description: string | null }[];
};

const IST = "Asia/Kolkata";
const whenFmt = new Intl.DateTimeFormat("en-IN", { timeZone: IST, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "numeric", month: "short", year: "numeric" });
const nowFmt = new Intl.DateTimeFormat("en-IN", { timeZone: IST, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export const forkyWhen = (d: Date) => whenFmt.format(d);

export function toForkyFacts(input: {
  slug: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  now: Date;
  day: { day: number; of: number } | null;
  banner: { stage: string | null; headline: string | null } | null;
  sessions: { title: string; startsAt: Date; endsAt: Date; state: string }[];
  tasks: { id: string; title: string; kind: string; points: number; dueAt: Date | null }[];
  projects: { id: string; repo: string; difficulty: string | null; github: { language?: string | null; description?: string | null } | null }[];
}): ForkyFacts {
  const { now } = input;
  return {
    base: `/e/${input.slug}`,
    title: input.title,
    dates: `${dayFmt.format(input.startsAt)} to ${dayFmt.format(input.endsAt)}`,
    now: `${nowFmt.format(now)} IST`,
    day: input.day ? `Day ${input.day.day} of ${input.day.of}` : null,
    banner: input.banner,
    sessions: input.sessions.map((s) => ({ title: s.title, when: `${forkyWhen(s.startsAt)} to ${forkyWhen(s.endsAt)} IST`, state: s.state })),
    tasks: input.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      kind: t.kind,
      points: t.points,
      due: t.dueAt ? `${forkyWhen(t.dueAt)} IST` : null,
      open: !t.dueAt || t.dueAt > now,
    })),
    projects: input.projects.map((p) => ({
      id: p.id,
      repo: p.repo,
      difficulty: p.difficulty,
      language: p.github?.language ?? null,
      description: p.github?.description ?? null,
    })),
  };
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?<![\w/])(?:\+?\d[\d\s-]{8,}\d)(?![\w/])/g;

/** Takes email addresses and phone numbers out of a question before it leaves the portal (free tier: Google may read it). */
export function redactPersonal(text: string) {
  return text.replace(EMAIL, "[email removed]").replace(PHONE, "[number removed]");
}
