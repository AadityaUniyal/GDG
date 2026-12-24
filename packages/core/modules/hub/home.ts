import "server-only";
import { and, asc, desc, eq, gt, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { announcements, challenges, sessionAttendance, submissions } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";
import { listEventDays } from "./queries";

/**
 * Everything the hub Home shows for one participant, in parallel small queries (indexed by event).
 * `registrationId` is null for staff who are not registered: they see the page but have no personal row.
 */
export async function getHomeData(
  db: DbOrTx,
  input: { eventId: string; userId: string; registrationId: string | null; sessionId: string | null; now: Date },
) {
  const { eventId, userId, registrationId, sessionId, now } = input;
  const [days, nextTask, news, attended] = await Promise.all([
    listEventDays(db, eventId),
    db
      .select({
        id: challenges.id,
        title: challenges.title,
        points: challenges.points,
        kind: challenges.kind,
        opensAt: challenges.opensAt,
        dueAt: challenges.dueAt,
        status: submissions.status,
      })
      .from(challenges)
      .leftJoin(submissions, and(eq(submissions.challengeId, challenges.id), eq(submissions.userId, userId)))
      .where(
        and(
          eq(challenges.eventId, eventId),
          isNotNull(challenges.opensAt),
          lte(challenges.opensAt, now),
          or(isNull(challenges.dueAt), gt(challenges.dueAt, now)),
          or(isNull(submissions.status), sql`${submissions.status} <> 'accepted'`),
        ),
      )
      .orderBy(sql`${challenges.dueAt} asc nulls last`, asc(challenges.sortOrder))
      .limit(1)
      .then((r) => r[0] ?? null),
    db
      .select({ id: announcements.id, title: announcements.title, body: announcements.body, tone: announcements.tone, pinned: announcements.pinned, publishedAt: announcements.publishedAt })
      .from(announcements)
      .where(
        and(
          eq(announcements.eventId, eventId),
          isNotNull(announcements.publishedAt),
          lte(announcements.publishedAt, now),
          or(isNull(announcements.expiresAt), gt(announcements.expiresAt, now)),
        ),
      )
      .orderBy(desc(announcements.pinned), desc(announcements.publishedAt))
      .limit(5),
    registrationId && sessionId
      ? db
          .select({ at: sessionAttendance.markedAt })
          .from(sessionAttendance)
          .where(and(eq(sessionAttendance.sessionId, sessionId), eq(sessionAttendance.registrationId, registrationId)))
          .limit(1)
          .then((r) => r.length > 0)
      : Promise.resolve(false),
  ]);
  return { days, nextTask, news, attended };
}
export type HomeData = Awaited<ReturnType<typeof getHomeData>>;
