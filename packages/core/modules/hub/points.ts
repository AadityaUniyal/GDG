import "server-only";
/** Leaderboard and hand-given points. The board is the sum of `points_ledger.delta` per person for one event. */
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { pointsLedger, registrations, users } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";
import { UserFacingError } from "@gdg/core/lib/errors";

export type BoardRow = { userId: string; name: string; points: number; rank: number };

/**
 * Ranked totals (ties share a rank). `asOf` limits it to points given up to that moment (a frozen board);
 * `since` to points given from that moment on (today's or this week's board).
 * Only people with a confirmed registration are ranked, so staff test points never top the board.
 */
export async function getLeaderboard(db: DbOrTx, eventId: string, opts: { asOf?: Date | null; since?: Date | null; limit?: number } = {}): Promise<BoardRow[]> {
  const asOf = opts.asOf ? sql`and pl.created_at <= ${opts.asOf}` : sql``;
  const since = opts.since ? sql`and pl.created_at >= ${opts.since}` : sql``;
  const res = await db.execute(sql`
    with totals as (
      select pl.user_id, sum(pl.delta)::int as points
      from points_ledger pl
      join registrations r on r.event_id = pl.event_id and r.user_id = pl.user_id and r.status = 'confirmed'
      where pl.event_id = ${eventId} ${asOf} ${since}
      group by pl.user_id
    )
    select t.user_id as "userId", u.name, t.points, (rank() over (order by t.points desc))::int as rank
    from totals t join users u on u.id = t.user_id
    where t.points <> 0
    order by t.points desc, u.name asc
    limit ${opts.limit ?? 100}`);
  return (res as unknown as { rows: BoardRow[] }).rows;
}

/** The viewer's own total and rank (null points when they have none yet). */
export function standingFor(board: BoardRow[], userId: string) {
  const mine = board.find((r) => r.userId === userId);
  return { points: mine?.points ?? null, rank: mine?.rank ?? null, players: board.length };
}

/** Every ledger row for one person (their "points history"). */
export async function pointsHistory(db: DbOrTx, eventId: string, userId: string) {
  return db
    .select({ id: pointsLedger.id, delta: pointsLedger.delta, reason: pointsLedger.reason, source: pointsLedger.source, createdAt: pointsLedger.createdAt })
    .from(pointsLedger)
    .where(and(eq(pointsLedger.eventId, eventId), eq(pointsLedger.userId, userId)))
    .orderBy(desc(pointsLedger.createdAt))
    .limit(100);
}

/** Hand-given points, newest first (staff view). */
export async function listManualPoints(db: DbOrTx, eventId: string) {
  return db
    .select({ id: pointsLedger.id, delta: pointsLedger.delta, reason: pointsLedger.reason, createdAt: pointsLedger.createdAt, name: users.name, email: users.email })
    .from(pointsLedger)
    .innerJoin(users, eq(users.id, pointsLedger.userId))
    .where(and(eq(pointsLedger.eventId, eventId), eq(pointsLedger.source, "manual")))
    .orderBy(desc(pointsLedger.createdAt))
    .limit(100);
}

export const manualPointsSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter the participant's account email"),
  delta: z
    .number({ message: "Points must be a number" })
    .int("Use a whole number")
    .min(-1000)
    .max(1000)
    .refine((v) => v !== 0, "Give a number other than 0"),
  reason: z.string().trim().min(3, "Say what the points are for").max(200),
});

export async function giveManualPoints(db: Db, actorId: string, eventId: string, input: z.output<typeof manualPointsSchema>) {
  return db.transaction(async (tx) => {
    const [person] = await tx
      .select({ id: users.id, name: users.name })
      .from(users)
      .innerJoin(registrations, and(eq(registrations.userId, users.id), eq(registrations.eventId, eventId), eq(registrations.status, "confirmed")))
      .where(eq(users.email, input.email))
      .limit(1);
    if (!person) throw new UserFacingError("No confirmed participant uses that email.");
    if (person.id === actorId) throw new UserFacingError("You can't give points to yourself. Ask another organiser.");
    const [row] = await tx
      .insert(pointsLedger)
      .values({ eventId, userId: person.id, delta: input.delta, reason: input.reason, source: "manual", sourceId: null, createdBy: actorId })
      .returning({ id: pointsLedger.id });
    await audit(tx, { actorId, action: "hub.points.manual", entity: "event", entityId: eventId, after: { id: row.id, userId: person.id, delta: input.delta, reason: input.reason } });
    return person.name;
  });
}

export async function removeManualPoints(db: Db, actorId: string, eventId: string, ledgerId: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .delete(pointsLedger)
      .where(and(eq(pointsLedger.id, ledgerId), eq(pointsLedger.eventId, eventId), eq(pointsLedger.source, "manual")))
      .returning({ userId: pointsLedger.userId, delta: pointsLedger.delta, reason: pointsLedger.reason });
    if (!row) throw new UserFacingError("Those points were already removed.");
    // Rolled back with the transaction: nobody removes points (or a penalty) given to themselves.
    if (row.userId === actorId) throw new UserFacingError("You can't change your own points. Ask another organiser.");
    await audit(tx, { actorId, action: "hub.points.remove", entity: "event", entityId: eventId, before: row });
  });
}
