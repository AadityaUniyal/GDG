import "server-only";
/**
 * GitHub projects for an event. Admins paste repository links; the hub fetches the description, language, health
 * checks and beginner issues from GitHub and caches them on the row (`github`, `fetchedAt`).
 */
import { and, asc, eq, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { challenges, eventProjects, PROJECT_DIFFICULTY } from "@gdg/core/db/schema";
import type { ProjectGithub } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";
import { UserFacingError } from "@gdg/core/lib/errors";
import { fetchGithubProject, GithubError } from "./github";
import { parseRepoPaste } from "./links";

export const MAX_PROJECTS = 50;
/** Cached GitHub data older than this is refreshed in the background when someone opens the Projects tab. */
export const PROJECT_STALE_MS = 6 * 3_600_000;

const projectColumns = {
  id: eventProjects.id,
  repo: eventProjects.repo,
  notesMd: eventProjects.notesMd,
  setupMd: eventProjects.setupMd,
  tags: eventProjects.tags,
  difficulty: eventProjects.difficulty,
  issueLabel: eventProjects.issueLabel,
  sortOrder: eventProjects.sortOrder,
  hidden: eventProjects.hidden,
  github: eventProjects.github,
  fetchedAt: eventProjects.fetchedAt,
};

/** Every project, hidden ones included (staff view). */
export async function listProjects(db: DbOrTx, eventId: string) {
  return db.select(projectColumns).from(eventProjects).where(eq(eventProjects.eventId, eventId)).orderBy(asc(eventProjects.sortOrder), asc(eventProjects.repo));
}
export type HubProject = Awaited<ReturnType<typeof listProjects>>[number];

/** What participants see: not hidden, and not archived on GitHub (archived repos can't take contributions). */
export async function listVisibleProjects(db: DbOrTx, eventId: string) {
  const rows = await listProjects(db, eventId);
  return rows.filter((p) => !p.hidden && !p.github?.archived);
}

export async function getProject(db: DbOrTx, eventId: string, projectId: string) {
  const [row] = await db
    .select(projectColumns)
    .from(eventProjects)
    .where(and(eq(eventProjects.id, projectId), eq(eventProjects.eventId, eventId)))
    .limit(1);
  return row ?? null;
}

/** Fetches one project from GitHub and stores the result (or the error, keeping the last good data). */
/** `eventId`, when given, must be the project's event (the staff action passes the hub it was pressed in). */
export async function refreshProject(db: DbOrTx, projectId: string, eventId?: string): Promise<{ ok: boolean; message?: string }> {
  const [row] = await db
    .select({ repo: eventProjects.repo, issueLabel: eventProjects.issueLabel, github: eventProjects.github })
    .from(eventProjects)
    .where(and(eq(eventProjects.id, projectId), eventId ? eq(eventProjects.eventId, eventId) : undefined))
    .limit(1);
  if (!row) return { ok: false, message: "Project not found" };
  try {
    const github = await fetchGithubProject(row.repo, row.issueLabel);
    await db.update(eventProjects).set({ github, fetchedAt: new Date(), updatedAt: new Date() }).where(eq(eventProjects.id, projectId));
    return { ok: true };
  } catch (err) {
    const message = err instanceof GithubError ? err.message : "Couldn't reach GitHub";
    if (!(err instanceof GithubError)) console.error("github refresh failed", row.repo, err);
    const kept: ProjectGithub = row.github
      ? { ...row.github, error: message }
      : { fullName: row.repo, description: null, language: null, stars: 0, openIssues: 0, goodFirstIssues: 0, pushedAt: null, archived: false, error: message };
    await db.update(eventProjects).set({ github: kept, fetchedAt: new Date() }).where(eq(eventProjects.id, projectId));
    return { ok: false, message };
  }
}

/**
 * Refreshes the event's stale projects, a few at a time. Each row is claimed first (its fetchedAt is bumped), so two
 * visitors arriving together don't both call GitHub for the same repo.
 */
export async function refreshStaleProjects(db: DbOrTx, eventId: string, now: Date, limit = 5) {
  const cutoff = new Date(now.getTime() - PROJECT_STALE_MS);
  const claimed = await db
    .update(eventProjects)
    .set({ fetchedAt: now })
    .where(
      and(
        eq(eventProjects.eventId, eventId),
        or(isNull(eventProjects.fetchedAt), lt(eventProjects.fetchedAt, cutoff)),
        sql`${eventProjects.id} in (select id from event_projects where event_id = ${eventId}
              and (fetched_at is null or fetched_at < ${cutoff}) order by fetched_at asc nulls first limit ${limit})`,
      ),
    )
    .returning({ id: eventProjects.id });
  for (const { id } of claimed) await refreshProject(db, id);
  return claimed.length;
}

/** Adds pasted repositories (skipping ones already on the event) and fetches each from GitHub. */
export async function addProjects(db: Db, actorId: string, eventId: string, paste: string, label: string) {
  const parsed = parseRepoPaste(paste, MAX_PROJECTS);
  if (parsed.repos.length === 0) {
    throw new UserFacingError(parsed.invalid.length ? `Those don't look like GitHub repositories: ${parsed.invalid.slice(0, 3).join(", ")}` : "Paste at least one GitHub link");
  }
  const issueLabel = label.trim().slice(0, 50) || "good first issue";
  const added = await db.transaction(async (tx) => {
    const [{ n, top }] = await tx
      .select({ n: sql<number>`count(*)::int`, top: sql<number>`coalesce(max(${eventProjects.sortOrder}), -1)::int` })
      .from(eventProjects)
      .where(eq(eventProjects.eventId, eventId));
    if (n + parsed.repos.length > MAX_PROJECTS) throw new UserFacingError(`An event can list at most ${MAX_PROJECTS} projects`);
    const rows = await tx
      .insert(eventProjects)
      .values(parsed.repos.map((repo, i) => ({ eventId, repo, issueLabel, sortOrder: top + 1 + i, createdBy: actorId })))
      .onConflictDoNothing()
      .returning({ id: eventProjects.id, repo: eventProjects.repo });
    await audit(tx, { actorId, action: "hub.projects.add", entity: "event", entityId: eventId, after: { repos: rows.map((r) => r.repo) } });
    return rows;
  });
  const results = await Promise.all(added.map((r) => refreshProject(db, r.id).then((res) => ({ ...res, repo: r.repo }))));
  const failed = results.filter((r) => !r.ok);
  return { added: added.length, skipped: parsed.repos.length - added.length + parsed.duplicates, invalid: parsed.invalid, failed };
}

export const projectEditSchema = z.object({
  notesMd: z.string().trim().max(5000).default(""),
  setupMd: z.string().trim().max(5000).default(""),
  tags: z
    .string()
    .default("")
    .transform((v) => [...new Set(v.split(",").map((t) => t.trim().slice(0, 24)).filter(Boolean))])
    .pipe(z.array(z.string()).max(8, "At most 8 tags")),
  difficulty: z
    .enum(["", ...PROJECT_DIFFICULTY])
    .default("")
    .transform((v) => (v === "" ? null : v)),
  issueLabel: z.string().trim().min(1, "Give the issue label to look for").max(50),
  hidden: z.boolean().default(false),
});

export async function updateProject(db: Db, actorId: string, eventId: string, projectId: string, input: z.output<typeof projectEditSchema>) {
  const labelChanged = await db.transaction(async (tx) => {
    const [before] = await tx
      .select({ issueLabel: eventProjects.issueLabel })
      .from(eventProjects)
      .where(and(eq(eventProjects.id, projectId), eq(eventProjects.eventId, eventId)))
      .limit(1);
    if (!before) throw new UserFacingError("That project was removed.");
    await tx.update(eventProjects).set({ ...input, updatedAt: new Date() }).where(eq(eventProjects.id, projectId));
    await audit(tx, { actorId, action: "hub.project.update", entity: "event", entityId: eventId, after: { projectId, hidden: input.hidden, difficulty: input.difficulty } });
    return before.issueLabel !== input.issueLabel;
  });
  // A new label means a different set of issues: fetch them now rather than in six hours.
  if (labelChanged) await refreshProject(db, projectId);
}

export async function moveProject(db: Db, eventId: string, projectId: string, direction: "up" | "down") {
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: eventProjects.id })
      .from(eventProjects)
      .where(eq(eventProjects.eventId, eventId))
      .orderBy(asc(eventProjects.sortOrder), asc(eventProjects.repo));
    const i = rows.findIndex((r) => r.id === projectId);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= rows.length) return;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    for (const [k, r] of rows.entries()) await tx.update(eventProjects).set({ sortOrder: k }).where(eq(eventProjects.id, r.id));
  });
}

export async function removeProject(db: Db, actorId: string, eventId: string, projectId: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .delete(eventProjects)
      .where(and(eq(eventProjects.id, projectId), eq(eventProjects.eventId, eventId)))
      .returning({ repo: eventProjects.repo });
    if (!row) throw new UserFacingError("That project was already removed.");
    await audit(tx, { actorId, action: "hub.project.remove", entity: "event", entityId: eventId, before: row });
  });
}

/** How many tasks point at each project (shown on the project page as "tasks for this repo"). */
export async function tasksPerProject(db: DbOrTx, eventId: string) {
  const rows = await db
    .select({ projectId: challenges.projectId, n: sql<number>`count(*)::int` })
    .from(challenges)
    .where(and(eq(challenges.eventId, eventId), sql`${challenges.projectId} is not null`, sql`${challenges.opensAt} is not null`))
    .groupBy(challenges.projectId);
  return new Map(rows.map((r) => [r.projectId!, r.n]));
}
