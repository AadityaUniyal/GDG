/** "Join the core team": roles the chapter is recruiting for, plus past terms for the alumni wall. */
import { and, asc, desc, eq, gt, isNull, lt, or } from "drizzle-orm";
import { z } from "zod";
import { profiles, teamOpenings, tenures, users } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import { UserFacingError } from "@gdg/core/lib/errors";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";

export const OPENING_DOMAINS = ["leadership", "tech", "events", "design", "content", "pr", "ops"] as const;
export const MAX_OPEN_OPENINGS = 12;

export const openingInputSchema = z.object({
  title: z.string().trim().min(2, "Give the role a name").max(80),
  domain: z.enum(OPENING_DOMAINS, { message: "Pick a team" }),
  description: z.string().trim().min(10, "Say a little about the role (10+ characters)").max(600),
  applyUrl: z
    .string()
    .trim()
    .transform((s) => s || null)
    .pipe(z.url({ protocol: /^https$/, message: "Use a full https:// link" }).nullable()),
  closesAt: z.date().nullable(),
});
export type OpeningInput = z.output<typeof openingInputSchema>;

const openingColumns = {
  id: teamOpenings.id,
  title: teamOpenings.title,
  domain: teamOpenings.domain,
  description: teamOpenings.description,
  applyUrl: teamOpenings.applyUrl,
  closesAt: teamOpenings.closesAt,
};

/** Public: open roles that haven't passed their closing time. */
export async function listOpenOpenings(db: DbOrTx, now: Date) {
  return db
    .select(openingColumns)
    .from(teamOpenings)
    .where(and(eq(teamOpenings.isOpen, true), or(isNull(teamOpenings.closesAt), gt(teamOpenings.closesAt, now))))
    .orderBy(asc(teamOpenings.domain), asc(teamOpenings.title));
}

export async function listAllOpenings(db: DbOrTx) {
  return db
    .select({ ...openingColumns, isOpen: teamOpenings.isOpen, createdAt: teamOpenings.createdAt })
    .from(teamOpenings)
    .orderBy(desc(teamOpenings.isOpen), desc(teamOpenings.createdAt));
}

export async function createOpening(db: Db, actorId: string, input: OpeningInput) {
  return db.transaction(async (tx) => {
    const open = await tx.select({ id: teamOpenings.id }).from(teamOpenings).where(eq(teamOpenings.isOpen, true));
    if (open.length >= MAX_OPEN_OPENINGS) throw new UserFacingError(`Close an older role first (at most ${MAX_OPEN_OPENINGS} open at once)`);
    const [row] = await tx
      .insert(teamOpenings)
      .values({ ...input, createdBy: actorId })
      .onConflictDoNothing()
      .returning({ id: teamOpenings.id });
    if (!row) throw new UserFacingError("There is already a role with that name on that team");
    await audit(tx, { actorId, action: "team.opening.create", entity: "team_opening", entityId: row.id, after: input });
    return row;
  });
}

export async function setOpeningOpen(db: Db, actorId: string, id: string, isOpen: boolean) {
  return db.transaction(async (tx) => {
    const [row] = await tx.update(teamOpenings).set({ isOpen }).where(eq(teamOpenings.id, id)).returning({ title: teamOpenings.title });
    if (!row) throw new UserFacingError("That role no longer exists");
    await audit(tx, { actorId, action: isOpen ? "team.opening.reopen" : "team.opening.close", entity: "team_opening", entityId: id, after: { isOpen } });
  });
}

export async function deleteOpening(db: Db, actorId: string, id: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx.delete(teamOpenings).where(eq(teamOpenings.id, id)).returning({ title: teamOpenings.title, domain: teamOpenings.domain });
    if (!row) throw new UserFacingError("That role was already deleted");
    await audit(tx, { actorId, action: "team.opening.delete", entity: "team_opening", entityId: id, before: row });
  });
}

/**
 * Past core teams, newest term first. Only people already listed on a team page in an earlier
 * term appear here, so this shows nothing that wasn't public before.
 */
export async function listAlumni(db: DbOrTx, currentTerm: string, maxTerms = 4) {
  const rows = await db
    .select({ term: tenures.term, title: tenures.title, domain: tenures.domain, name: users.name, handle: profiles.handle, webProfile: profiles.webProfile })
    .from(tenures)
    .innerJoin(users, eq(users.id, tenures.userId))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(lt(tenures.term, currentTerm))
    .orderBy(desc(tenures.term), asc(tenures.sortOrder), asc(users.name));
  const terms: { term: string; people: { name: string; title: string; handle: string | null }[] }[] = [];
  for (const r of rows) {
    let group = terms.find((t) => t.term === r.term);
    if (!group) {
      if (terms.length >= maxTerms) continue;
      group = { term: r.term, people: [] };
      terms.push(group);
    }
    // Link a profile only when its owner opted into a public web page.
    group.people.push({ name: r.name, title: r.title, handle: r.webProfile ? r.handle : null });
  }
  return terms;
}
