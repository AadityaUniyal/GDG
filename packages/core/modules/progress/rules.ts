/**
 * Badges, streaks and levels. Everything here is derived from attendance and certificates, so
 * there is no separate "points" table to drift out of sync, and nothing can be farmed by
 * registering and not turning up: only check-ins count.
 * Pure module (no DB): unit-tested in tests/unit/progress.test.ts.
 */
import type { EventKind } from "@gdg/core/db/schema";

export type Attendance = {
  kind: EventKind;
  /** When the event started. */
  startsAt: Date;
  /** When the event ends: the show-up rate only counts events that have ended. */
  endsAt: Date;
  /** When the member registered. */
  registeredAt: Date;
};

export type CertificateKind = "participation" | "winner" | "speaker" | "volunteer" | "organizer";

export type History = {
  attended: Attendance[];
  certificates: CertificateKind[];
  /** Confirmed registrations for events that have ended, attended or not (for the "showed up" ratio). */
  confirmed: number;
};

export type BadgeTone = "blue" | "green" | "yellow" | "red";

export type Badge = {
  id: string;
  name: string;
  description: string;
  tone: BadgeTone;
  /** 0..1 progress toward earning it; 1 = earned. */
  progress: number;
  /** Human progress, e.g. "2 / 3 workshops". */
  progressLabel: string;
  earned: boolean;
};

const IST_OFFSET_MS = 330 * 60_000;

/** "2026-12" for a date, in IST (the chapter's calendar). */
export function monthKey(d: Date): string {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, "0")}`;
}

function prevMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/**
 * Consecutive calendar months (IST) with at least one check-in.
 * `current` counts back from this month, or from last month if this month has none yet
 * (so a streak isn't "lost" on the 1st). `best` is the longest run ever.
 */
export function computeStreak(attended: readonly Attendance[], now: Date): { current: number; best: number; months: Set<string> } {
  const months = new Set(attended.map((a) => monthKey(a.startsAt)));
  let cursor = monthKey(now);
  if (!months.has(cursor)) cursor = prevMonth(cursor);
  let current = 0;
  while (months.has(cursor)) {
    current++;
    cursor = prevMonth(cursor);
  }
  let best = 0;
  for (const m of months) {
    if (months.has(prevMonth(m))) continue; // not the start of a run
    let run = 0;
    let k = m;
    while (months.has(k)) {
      run++;
      k = nextMonth(k);
    }
    best = Math.max(best, run);
  }
  return { current, best, months };
}

function nextMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** XP per thing. Attending is what matters; certificates reward going further. */
export const XP = {
  checkIn: 50,
  hackathon: 100, // on top of the check-in
  certificate: { participation: 25, volunteer: 75, speaker: 150, winner: 200, organizer: 150 } satisfies Record<CertificateKind, number>,
} as const;

export function computeXp(h: History): number {
  let xp = 0;
  for (const a of h.attended) xp += XP.checkIn + (a.kind === "hackathon" ? XP.hackathon : 0);
  for (const c of h.certificates) xp += XP.certificate[c];
  return xp;
}

export const LEVELS = [
  { min: 0, name: "Hello World" },
  { min: 100, name: "Debugger" },
  { min: 300, name: "Builder" },
  { min: 600, name: "Shipper" },
  { min: 1000, name: "Architect" },
  { min: 1600, name: "Googler-in-training" },
] as const;

export function levelFor(xp: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].min) i++;
  const next = LEVELS[i + 1];
  const floor = LEVELS[i].min;
  return {
    level: i + 1,
    name: LEVELS[i].name,
    xp,
    nextName: next?.name ?? null,
    /** XP still needed for the next level, or 0 at max. */
    toNext: next ? next.min - xp : 0,
    /** 0..1 through the current level. */
    progress: next ? (xp - floor) / (next.min - floor) : 1,
  };
}

const EARLY_BIRD_DAYS = 7;

function badge(id: string, name: string, description: string, tone: BadgeTone, have: number, need: number, unit: string): Badge {
  const capped = Math.min(have, need);
  return {
    id,
    name,
    description,
    tone,
    progress: need === 0 ? 1 : capped / need,
    progressLabel: `${capped} / ${need} ${unit}`,
    earned: have >= need,
  };
}

/** Every badge, earned or not, in display order. */
export function computeBadges(h: History, now: Date): Badge[] {
  const count = (k: EventKind) => h.attended.filter((a) => a.kind === k).length;
  const early = h.attended.filter((a) => a.startsAt.getTime() - a.registeredAt.getTime() >= EARLY_BIRD_DAYS * 86_400_000).length;
  const kinds = new Set(h.attended.map((a) => a.kind)).size;
  const { best } = computeStreak(h.attended, now);
  const certs = (k: CertificateKind) => h.certificates.filter((c) => c === k).length;

  return [
    badge("first-commit", "First Commit", "Check in to your first GDG event.", "blue", h.attended.length, 1, "event"),
    badge("regular", "Regular", "Attend 5 events.", "green", h.attended.length, 5, "events"),
    badge("core-dump", "Core Dump", "Attend 15 events. You basically live here.", "red", h.attended.length, 15, "events"),
    badge("workshop-wizard", "Workshop Wizard", "Attend 3 hands-on workshops.", "yellow", count("workshop"), 3, "workshops"),
    badge("jammer", "Study Jammer", "Complete a study jam.", "blue", count("study_jam"), 1, "study jam"),
    badge("hacker", "Hacker", "Show up to a hackathon.", "red", count("hackathon"), 1, "hackathon"),
    badge("devfest", "DevFester", "Attend a DevFest.", "green", count("devfest"), 1, "DevFest"),
    badge("explorer", "Explorer", "Try 4 different kinds of events.", "yellow", kinds, 4, "kinds"),
    badge("early-bird", "Early Bird", `Register a week or more ahead, 3 times.`, "green", early, 3, "early sign-ups"),
    badge("on-fire", "On Fire", "Attend something 3 months in a row.", "red", best, 3, "months"),
    badge("helping-hand", "Helping Hand", "Volunteer at an event.", "blue", certs("volunteer") + certs("organizer"), 1, "volunteer cert"),
    badge("mic-drop", "Mic Drop", "Speak at a GDG event.", "yellow", certs("speaker"), 1, "talk"),
    badge("champion", "Champion", "Win a hackathon or challenge.", "red", certs("winner"), 1, "win"),
  ];
}

/**
 * Share of confirmed tickets the member actually used, or null with no confirmed tickets.
 * `confirmed` only counts ended events, so the check-ins must too: counting a check-in at a still-running event
 * pushed the rate past 100%. Clamped as well, since a checked-in registration can later be cancelled.
 */
export function showUpRate(h: History, now: Date): number | null {
  if (h.confirmed === 0) return null;
  const showedUp = h.attended.filter((a) => a.endsAt < now).length;
  return Math.min(100, Math.round((showedUp / h.confirmed) * 100));
}
