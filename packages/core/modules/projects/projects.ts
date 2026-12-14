/**
 * Member projects: the "Ship" step. Owners create and edit their own; published projects appear in the public
 * showcase and on the owner's public page (if they turned one on). Staff can hide a project without deleting it.
 */
import { and, desc, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { events, profiles, projects, registrations, users } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";
import { UserFacingError } from "@gdg/core/lib/errors";

export const MAX_PROJECTS_PER_MEMBER = 20;

const httpsUrl = (label: string) =>
  z
    .string()
    .trim()
    .max(300)
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^https:\/\/[^\s]+\.[^\s]+/.test(v), `Use a full https:// ${label} link`)
    .nullable();

export const projectInputSchema = z.object({
  title: z.string().trim().min(2, "Give it a name").max(80),
  summary: z.string().trim().min(10, "Say what it does in a sentence (10+ characters)").max(280),
  repoUrl: httpsUrl("code"),
  demoUrl: httpsUrl("demo"),
  eventId: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^[0-9a-f-]{36}$/i.test(v), "Pick an event from the list")
    .nullable(),
  tech: z
    .string()
    .default("")
    .transform((v) => {
      const seen = new Set<string>();
      return v
        .split(",")
        .map((t) => t.trim().replace(/\s+/g, " "))
        .filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()));
    })
    .pipe(z.array(z.string().max(30, "Keep each tag under 30 characters")).max(8, "Up to 8 tags")),
  isPublished: z.boolean(),
});
export type ProjectInput = z.output<typeof projectInputSchema>;

/** Events a member can say they built something at: ones they registered for (not cancelled). */
export async function projectEventOptions(db: DbOrTx, userId: string) {
  return db
    .select({ id: events.id, title: events.title, startsAt: events.startsAt })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(and(eq(registrations.userId, userId), ne(registrations.status, "cancelled")))
    .orderBy(desc(events.startsAt))
    .limit(50);
}

async function assertEventAllowed(db: DbOrTx, userId: string, eventId: string | null) {
  if (!eventId) return;
  const options = await projectEventOptions(db, userId);
  if (!options.some((o) => o.id === eventId)) throw new UserFacingError("You can only link events you registered for");
}

export async function listMyProjects(db: DbOrTx, userId: string) {
  return db
    .select({
      id: projects.id,
      title: projects.title,
      summary: projects.summary,
      repoUrl: projects.repoUrl,
      demoUrl: projects.demoUrl,
      eventId: projects.eventId,
      eventTitle: events.title,
      tech: projects.tech,
      isPublished: projects.isPublished,
      hiddenAt: projects.hiddenAt,
    })
    .from(projects)
    .leftJoin(events, eq(events.id, projects.eventId))
    .where(eq(projects.ownerId, userId))
    .orderBy(desc(projects.createdAt));
}

export async function createProject(db: Db, userId: string, input: ProjectInput) {
  await assertEventAllowed(db, userId, input.eventId);
  return db.transaction(async (tx) => {
    const mine = await tx.select({ id: projects.id }).from(projects).where(eq(projects.ownerId, userId));
    if (mine.length >= MAX_PROJECTS_PER_MEMBER) throw new UserFacingError(`You can list up to ${MAX_PROJECTS_PER_MEMBER} projects`);
    const [row] = await tx.insert(projects).values({ ownerId: userId, ...input }).returning({ id: projects.id });
    return row;
  });
}

export async function updateProject(db: Db, userId: string, projectId: string, input: ProjectInput) {
  await assertEventAllowed(db, userId, input.eventId);
  const res = await db
    .update(projects)
    .set(input)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, userId)))
    .returning({ id: projects.id });
  if (!res.length) throw new UserFacingError("That project isn't yours, or it was deleted");
}

export async function deleteProject(db: Db, userId: string, projectId: string) {
  const res = await db
    .delete(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, userId)))
    .returning({ id: projects.id });
  if (!res.length) throw new UserFacingError("That project was already deleted");
}

/** Staff moderation: hide or restore a project in the showcase. Audited. */
export async function setProjectHidden(db: Db, actorId: string, projectId: string, hidden: boolean) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(projects)
      .set({ hiddenAt: hidden ? new Date() : null })
      .where(eq(projects.id, projectId))
      .returning({ id: projects.id, title: projects.title });
    if (!row) throw new UserFacingError("Project not found");
    await audit(tx, { actorId, action: hidden ? "project.hide" : "project.unhide", entity: "project", entityId: projectId, after: { title: row.title } });
  });
}

const showcaseColumns = {
  id: projects.id,
  title: projects.title,
  summary: projects.summary,
  repoUrl: projects.repoUrl,
  demoUrl: projects.demoUrl,
  tech: projects.tech,
  createdAt: projects.createdAt,
  ownerName: users.name,
  ownerHandle: profiles.handle,
  ownerWebProfile: profiles.webProfile,
  eventTitle: events.title,
  eventSlug: events.slug,
};

const visible = and(eq(projects.isPublished, true), isNull(projects.hiddenAt), isNull(users.deletedAt));

/** Published, not hidden. Owner handles are only returned when the owner has a public page. */
export async function listShowcase(db: DbOrTx, limit = 60) {
  const rows = await db
    .select(showcaseColumns)
    .from(projects)
    .innerJoin(users, eq(users.id, projects.ownerId))
    .leftJoin(profiles, eq(profiles.userId, projects.ownerId))
    .leftJoin(events, and(eq(events.id, projects.eventId), ne(events.status, "draft")))
    .where(visible)
    .orderBy(desc(projects.createdAt))
    .limit(limit);
  return rows.map(({ ownerWebProfile, ownerHandle, ...r }) => ({ ...r, ownerHandle: ownerWebProfile ? ownerHandle : null }));
}
export type ShowcaseProject = Awaited<ReturnType<typeof listShowcase>>[number];

/** Staff list for moderation, newest first, including hidden ones. */
export async function listProjectsForStaff(db: DbOrTx) {
  return db
    .select({ ...showcaseColumns, isPublished: projects.isPublished, hiddenAt: projects.hiddenAt })
    .from(projects)
    .innerJoin(users, eq(users.id, projects.ownerId))
    .leftJoin(profiles, eq(profiles.userId, projects.ownerId))
    .leftJoin(events, eq(events.id, projects.eventId))
    .orderBy(desc(projects.createdAt))
    .limit(200);
}

/** A public page's data: only if the member turned the page on. Never email or roll number. */
export async function getPublicProfile(db: DbOrTx, handle: string) {
  if (!/^[a-z0-9][a-z0-9-]{1,38}$/.test(handle)) return null;
  const [p] = await db
    .select({
      userId: profiles.userId,
      handle: profiles.handle,
      name: users.name,
      image: users.image,
      program: profiles.program,
      gradYear: profiles.gradYear,
      bio: profiles.bio,
      skills: profiles.skills,
      githubUrl: profiles.githubUrl,
      linkedinUrl: profiles.linkedinUrl,
      websiteUrl: profiles.websiteUrl,
      memberSince: users.createdAt,
    })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(and(eq(profiles.handle, handle), eq(profiles.webProfile, true), isNull(users.deletedAt)))
    .limit(1);
  if (!p) return null;
  const projectRows = await db
    .select(showcaseColumns)
    .from(projects)
    .innerJoin(users, eq(users.id, projects.ownerId))
    .leftJoin(profiles, eq(profiles.userId, projects.ownerId))
    .leftJoin(events, and(eq(events.id, projects.eventId), ne(events.status, "draft")))
    .where(and(visible, eq(projects.ownerId, p.userId)))
    .orderBy(desc(projects.createdAt));
  const attended = await db
    .select({ title: events.title, slug: events.slug, startsAt: events.startsAt })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(and(eq(registrations.userId, p.userId), isNotNull(registrations.checkedInAt), ne(events.status, "draft")))
    .orderBy(desc(events.startsAt))
    .limit(30);
  return { ...p, projects: projectRows.map(({ ownerWebProfile: _w, ...r }) => r), attended };
}

