import { asc, eq } from "drizzle-orm";
import { profiles, tenures, userRoles, users } from "@gdg/core/db/schema";
import type { Role } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";

export async function getTeamForTerm(db: DbOrTx, term: string) {
  return db
    .select({
      id: tenures.id,
      title: tenures.title,
      domain: tenures.domain,
      name: users.name,
      image: users.image,
      handle: profiles.handle,
      githubUrl: profiles.githubUrl,
      linkedinUrl: profiles.linkedinUrl,
    })
    .from(tenures)
    .innerJoin(users, eq(users.id, tenures.userId))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(tenures.term, term))
    .orderBy(asc(tenures.sortOrder), asc(users.name));
}

export async function getRoles(db: DbOrTx, userId: string): Promise<Role[]> {
  const rows = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId));
  return rows.map((r) => r.role);
}
