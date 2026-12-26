import "server-only";
import { and, count, eq, max, sql } from "drizzle-orm";
import { authAccounts, challenges, eventSessions, pointsLedger, profiles, sessionAttendance, submissions } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";

/**
 * Sticker badges for one participant at one event (board section 14). Every sticker comes from a record that already
 * exists; nothing is stored for badges themselves:
 *
 * - git: a GitHub link on the profile, or a GitHub sign-in.
 * - first_commit / reader / pr_opened / showcase: an accepted submission on a quest / report / contribution / showcase task.
 * - merged: a contribution whose automatic check saw the pull request merged.
 * - checks: attended every session of the event.
 * - helper: an organiser gave manual points marked as Helper (Console → Points).
 */
export const BADGE_KEYS = ["git", "first_commit", "reader", "pr_opened", "merged", "checks", "helper", "showcase"] as const;
export type BadgeKey = (typeof BADGE_KEYS)[number];

/** Manual points whose reason starts with this give the Helper sticker. */
export const HELPER_PREFIX = "Helper: ";

export type Badge = {
  key: BadgeKey;
  earned: boolean;
  earnedAt: Date | null;
  /** Points tied to the activity, when the event sets any (e.g. "up to 150"). */
  points: string | null;
};

type KindRow = { kind: string; at: Date | null; top: number | null };

export async function getBadges(db: DbOrTx, input: { eventId: string; userId: string; registrationId: string | null; attendancePoints: number }) {
  const { eventId, userId, registrationId } = input;
  const [github, accepted, merged, kindPoints, sessionTotal, attendedRows, helper] = await Promise.all([
    db
      .select({ url: profiles.githubUrl })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1)
      .then(async (r) => {
        if (r[0]?.url) return true;
        const a = await db
          .select({ id: authAccounts.id })
          .from(authAccounts)
          .where(and(eq(authAccounts.userId, userId), eq(authAccounts.providerId, "github")))
          .limit(1);
        return a.length > 0;
      }),
    // First accepted submission per task kind.
    db
      .select({
        kind: challenges.kind,
        n: count(),
        at: sql<Date>`min(coalesce(${submissions.reviewedAt}, ${submissions.updatedAt}))`.mapWith((v) => new Date(v)),
      })
      .from(submissions)
      .innerJoin(challenges, eq(challenges.id, submissions.challengeId))
      .where(and(eq(challenges.eventId, eventId), eq(submissions.userId, userId), eq(submissions.status, "accepted")))
      .groupBy(challenges.kind),
    db
      .select({ at: max(submissions.updatedAt) })
      .from(submissions)
      .innerJoin(challenges, eq(challenges.id, submissions.challengeId))
      .where(
        and(
          eq(challenges.eventId, eventId),
          eq(submissions.userId, userId),
          eq(challenges.kind, "contribution"),
          sql`${submissions.meta} -> 'verify' ->> 'prState' = 'merged'`,
        ),
      )
      .then((r) => r[0]?.at ?? null),
    // The most a scheduled task of each kind is worth, for the "up to N pts" pill.
    db
      .select({ kind: challenges.kind, top: max(challenges.points) })
      .from(challenges)
      .where(and(eq(challenges.eventId, eventId), sql`${challenges.opensAt} is not null`))
      .groupBy(challenges.kind),
    db
      .select({ n: count() })
      .from(eventSessions)
      .where(eq(eventSessions.eventId, eventId))
      .then((r) => r[0]?.n ?? 0),
    registrationId
      ? db
          .select({ n: count(), at: max(sessionAttendance.markedAt) })
          .from(sessionAttendance)
          .innerJoin(eventSessions, eq(eventSessions.id, sessionAttendance.sessionId))
          .where(and(eq(sessionAttendance.registrationId, registrationId), eq(eventSessions.eventId, eventId)))
          .then((r) => r[0] ?? { n: 0, at: null })
      : Promise.resolve({ n: 0, at: null }),
    db
      .select({ at: max(pointsLedger.createdAt) })
      .from(pointsLedger)
      .where(
        and(
          eq(pointsLedger.eventId, eventId),
          eq(pointsLedger.userId, userId),
          eq(pointsLedger.source, "manual"),
          sql`${pointsLedger.delta} > 0`,
          sql`starts_with(${pointsLedger.reason}, ${HELPER_PREFIX})`,
        ),
      )
      .then((r) => r[0]?.at ?? null),
  ]);

  const byKind = new Map<string, KindRow>();
  for (const k of kindPoints) byKind.set(k.kind, { kind: k.kind, at: null, top: k.top });
  for (const a of accepted) byKind.set(a.kind, { ...(byKind.get(a.kind) ?? { kind: a.kind, top: null }), at: a.at });
  const kind = (k: string, prefix: string): Pick<Badge, "earned" | "earnedAt" | "points"> => {
    const row = byKind.get(k);
    return { earned: Boolean(row?.at), earnedAt: row?.at ?? null, points: row?.top ? `${prefix}${row.top} pts` : null };
  };
  const allChecks = sessionTotal > 0 && attendedRows.n >= sessionTotal;

  const badges: Badge[] = [
    { key: "git", earned: github, earnedAt: null, points: null },
    { key: "first_commit", ...kind("quest", "up to ") },
    { key: "reader", ...kind("report", "up to ") },
    { key: "pr_opened", ...kind("contribution", "up to ") },
    { key: "merged", earned: merged !== null, earnedAt: merged, points: "0 pts · badge" },
    {
      key: "checks",
      earned: allChecks,
      earnedAt: allChecks ? attendedRows.at : null,
      points: input.attendancePoints > 0 && sessionTotal > 0 ? `${input.attendancePoints * sessionTotal} pts` : null,
    },
    { key: "helper", earned: helper !== null, earnedAt: helper, points: null },
    { key: "showcase", ...kind("showcase", "+") },
  ];
  /** Accepted pull requests (contribution tasks), for the share card. */
  const prs = accepted.find((a) => a.kind === "contribution")?.n ?? 0;
  return { badges, sessionTotal, attended: attendedRows.n, prs };
}
export type BadgeSheet = Awaited<ReturnType<typeof getBadges>>;
