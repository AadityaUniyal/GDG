/** Teammate finder: members who opted in (profiles.openToTeam). Signed-in members only; never public. */
import { and, eq, gt, inArray, isNull, ne, sql } from "drizzle-orm";
import { events, profiles, registrations, users } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";

export type Teammate = {
  userId: string;
  name: string;
  image: string | null;
  handle: string | null;
  program: string | null;
  gradYear: number | null;
  bio: string | null;
  skills: string[];
  githubUrl: string | null;
  linkedinUrl: string | null;
  /** Upcoming events this person and the viewer are both confirmed for. */
  sharedEvents: string[];
};

export async function listTeammates(db: DbOrTx, viewerId: string, now: Date, skill?: string): Promise<Teammate[]> {
  const wanted = skill?.trim().toLowerCase();
  const rows = await db
    .select({
      userId: profiles.userId,
      name: users.name,
      image: users.image,
      handle: profiles.handle,
      program: profiles.program,
      gradYear: profiles.gradYear,
      bio: profiles.bio,
      skills: profiles.skills,
      githubUrl: profiles.githubUrl,
      linkedinUrl: profiles.linkedinUrl,
    })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(
      and(
        eq(profiles.openToTeam, true),
        // Deleted accounts keep their profile row (soft delete), so they must be filtered out here.
        isNull(users.deletedAt),
        ne(profiles.userId, viewerId),
        wanted ? sql`exists (select 1 from unnest(${profiles.skills}) s where lower(s) = ${wanted})` : undefined,
      ),
    )
    .orderBy(users.name)
    .limit(200);
  if (rows.length === 0) return [];

  // Which upcoming events does the viewer share with each person?
  const mine = db
    .select({ eventId: registrations.eventId })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(and(eq(registrations.userId, viewerId), eq(registrations.status, "confirmed"), gt(events.endsAt, now)));
  const shared = await db
    .select({ userId: registrations.userId, title: events.title })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(
      and(
        inArray(registrations.eventId, mine),
        inArray(
          registrations.userId,
          rows.map((r) => r.userId),
        ),
        eq(registrations.status, "confirmed"),
      ),
    );

  return rows
    .map((r) => ({ ...r, sharedEvents: shared.filter((s) => s.userId === r.userId).map((s) => s.title) }))
    .sort((a, b) => b.sharedEvents.length - a.sharedEvents.length);
}

/** Most common skills among people listed, for the filter chips. */
export async function teammateSkills(db: DbOrTx, limit = 16) {
  const rows = await db
    .select({ skills: profiles.skills })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(and(eq(profiles.openToTeam, true), isNull(users.deletedAt)))
    .limit(500);
  const counts = new Map<string, number>();
  for (const r of rows) for (const s of r.skills) counts.set(s.toLowerCase(), (counts.get(s.toLowerCase()) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([s]) => s);
}
