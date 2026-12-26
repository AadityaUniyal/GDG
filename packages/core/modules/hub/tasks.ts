import "server-only";
/**
 * Tasks (the `challenges` table), participant submissions and their review. Points live only in `points_ledger`:
 * accepting a submission writes one row tied to it; rejecting or asking for changes removes that row, so the
 * leaderboard is always the plain sum of the ledger.
 */
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { CHALLENGE_KINDS, challenges, eventProjects, events, pointsLedger, registrations, submissions, users } from "@gdg/core/db/schema";
import type { SubmissionMeta } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";
import { UserFacingError } from "@gdg/core/lib/errors";
import { parsePullRequestUrl } from "./links";
import { clearBannerButtons } from "@gdg/core/modules/events/banner-cta";

export const MAX_TASKS = 60;

/* ───────────────────────── Staff: tasks ───────────────────────── */

export const taskInputSchema = z
  .object({
    title: z.string().trim().min(3, "Title is too short").max(120),
    bodyMd: z.string().trim().max(20_000).default(""),
    points: z.number({ message: "Points must be a number" }).int().min(0).max(10_000),
    kind: z.enum(CHALLENGE_KINDS).default("report"),
    /** Null = draft. */
    opensAt: z.date().nullable(),
    dueAt: z.date().nullable(),
    acceptsLink: z.boolean(),
    acceptsText: z.boolean(),
    autoAccept: z.boolean(),
    maxAttempts: z.number().int().min(1).max(20).default(3),
    projectId: z.string().uuid().nullable(),
    verifyPr: z.boolean(),
  })
  .superRefine((t, ctx) => {
    if (!t.acceptsLink && !t.acceptsText) ctx.addIssue({ code: "custom", path: ["acceptsLink"], message: "Accept a link, text or both" });
    if (t.dueAt && t.opensAt && t.dueAt <= t.opensAt) ctx.addIssue({ code: "custom", path: ["dueAt"], message: "The deadline must be after it opens" });
    if (t.verifyPr && !t.acceptsLink) ctx.addIssue({ code: "custom", path: ["verifyPr"], message: "Checking pull requests needs a link answer" });
  });
export type TaskInput = z.output<typeof taskInputSchema>;

function taskValues(input: TaskInput) {
  return {
    title: input.title,
    bodyMd: input.bodyMd,
    points: input.points,
    kind: input.kind,
    opensAt: input.opensAt,
    dueAt: input.dueAt,
    accepts: [...(input.acceptsLink ? ["link"] : []), ...(input.acceptsText ? ["text"] : [])],
    fileKinds: [] as string[],
    autoAccept: input.autoAccept,
    maxAttempts: input.maxAttempts,
    projectId: input.projectId,
    verify: input.verifyPr ? ("github_pr" as const) : ("none" as const),
  };
}

async function checkProject(tx: DbOrTx, eventId: string, projectId: string | null) {
  if (!projectId) return;
  const [p] = await tx.select({ id: eventProjects.id }).from(eventProjects).where(and(eq(eventProjects.id, projectId), eq(eventProjects.eventId, eventId))).limit(1);
  if (!p) throw new UserFacingError("Pick one of this event's projects");
}

export async function createTask(db: Db, actorId: string, eventId: string, input: TaskInput) {
  return db.transaction(async (tx) => {
    await checkProject(tx, eventId, input.projectId);
    const [{ n, top }] = await tx
      .select({ n: sql<number>`count(*)::int`, top: sql<number>`coalesce(max(${challenges.sortOrder}), -1)::int` })
      .from(challenges)
      .where(eq(challenges.eventId, eventId));
    if (n >= MAX_TASKS) throw new UserFacingError(`An event can have at most ${MAX_TASKS} tasks`);
    const [row] = await tx
      .insert(challenges)
      .values({ ...taskValues(input), eventId, sortOrder: top + 1, createdBy: actorId })
      .returning({ id: challenges.id });
    await audit(tx, { actorId, action: "hub.task.create", entity: "event", entityId: eventId, after: { id: row.id, title: input.title, points: input.points } });
    return row.id;
  });
}

export async function updateTask(db: Db, actorId: string, eventId: string, taskId: string, input: TaskInput) {
  return db.transaction(async (tx) => {
    await checkProject(tx, eventId, input.projectId);
    const [row] = await tx
      .update(challenges)
      .set({ ...taskValues(input), updatedAt: new Date() })
      .where(and(eq(challenges.id, taskId), eq(challenges.eventId, eventId)))
      .returning({ id: challenges.id });
    if (!row) throw new UserFacingError("That task was removed.");
    await audit(tx, { actorId, action: "hub.task.update", entity: "event", entityId: eventId, after: { id: taskId, title: input.title, points: input.points } });
  });
}

/** Publishing opens a draft now; un-publishing hides it again (submissions are kept). */
export async function setTaskOpen(db: Db, actorId: string, eventId: string, taskId: string, open: boolean) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(challenges)
      .set({ opensAt: open ? new Date() : null, updatedAt: new Date() })
      .where(and(eq(challenges.id, taskId), eq(challenges.eventId, eventId)))
      .returning({ title: challenges.title, dueAt: challenges.dueAt });
    if (!row) throw new UserFacingError("That task was removed.");
    if (open && row.dueAt && row.dueAt <= new Date()) throw new UserFacingError("Its deadline has passed. Move the deadline first.");
    await audit(tx, { actorId, action: open ? "hub.task.open" : "hub.task.hide", entity: "event", entityId: eventId, after: { id: taskId } });
  });
}

export async function removeTask(db: Db, actorId: string, eventId: string, taskId: string) {
  return db.transaction(async (tx) => {
    const subs = await tx.select({ id: submissions.id }).from(submissions).where(eq(submissions.challengeId, taskId));
    if (subs.length) {
      // Their points go too: the ledger rows point at submissions that are about to disappear.
      await tx.delete(pointsLedger).where(and(eq(pointsLedger.source, "submission"), inArray(pointsLedger.sourceId, subs.map((s) => s.id))));
    }
    const [row] = await tx
      .delete(challenges)
      .where(and(eq(challenges.id, taskId), eq(challenges.eventId, eventId)))
      .returning({ title: challenges.title });
    if (!row) throw new UserFacingError("That task was already removed.");
    await clearBannerButtons(tx, eventId, `task:${taskId}`);
    await audit(tx, { actorId, action: "hub.task.remove", entity: "event", entityId: eventId, before: { ...row, submissions: subs.length } });
  });
}

/** Staff list: every task with submission counts by status. */
export async function listTasksForStaff(db: DbOrTx, eventId: string) {
  return db
    .select({
      id: challenges.id,
      title: challenges.title,
      bodyMd: challenges.bodyMd,
      points: challenges.points,
      kind: challenges.kind,
      opensAt: challenges.opensAt,
      dueAt: challenges.dueAt,
      accepts: challenges.accepts,
      autoAccept: challenges.autoAccept,
      maxAttempts: challenges.maxAttempts,
      projectId: challenges.projectId,
      verify: challenges.verify,
      pending: sql<number>`(select count(*)::int from submissions s where s.challenge_id = "challenges"."id" and s.status = 'pending')`,
      accepted: sql<number>`(select count(*)::int from submissions s where s.challenge_id = "challenges"."id" and s.status = 'accepted')`,
      total: sql<number>`(select count(*)::int from submissions s where s.challenge_id = "challenges"."id")`,
    })
    .from(challenges)
    .where(eq(challenges.eventId, eventId))
    .orderBy(asc(challenges.sortOrder), asc(challenges.createdAt));
}
export type StaffTask = Awaited<ReturnType<typeof listTasksForStaff>>[number];

/* ───────────────────────── Participants ───────────────────────── */

/** Open (published, already unlocked) tasks with the viewer's own submission, if any. */
export async function listTasksForParticipant(db: DbOrTx, eventId: string, userId: string, now: Date) {
  return db
    .select({
      id: challenges.id,
      title: challenges.title,
      bodyMd: challenges.bodyMd,
      points: challenges.points,
      kind: challenges.kind,
      opensAt: challenges.opensAt,
      dueAt: challenges.dueAt,
      accepts: challenges.accepts,
      maxAttempts: challenges.maxAttempts,
      projectId: challenges.projectId,
      verify: challenges.verify,
      projectRepo: eventProjects.repo,
      submission: {
        id: submissions.id,
        status: submissions.status,
        url: submissions.url,
        text: submissions.text,
        awarded: submissions.awarded,
        attempts: submissions.attempts,
        reviewNote: submissions.reviewNote,
        meta: submissions.meta,
        updatedAt: submissions.updatedAt,
      },
    })
    .from(challenges)
    .leftJoin(submissions, and(eq(submissions.challengeId, challenges.id), eq(submissions.userId, userId)))
    .leftJoin(eventProjects, eq(eventProjects.id, challenges.projectId))
    .where(and(eq(challenges.eventId, eventId), sql`${challenges.opensAt} is not null`, sql`${challenges.opensAt} <= ${now}`))
    .orderBy(sql`${challenges.dueAt} asc nulls last`, asc(challenges.sortOrder))
    .then((rows) => rows.map((r) => ({ ...r, submission: r.submission?.id ? r.submission : null })));
}
export type ParticipantTask = Awaited<ReturnType<typeof listTasksForParticipant>>[number];

export const submitInputSchema = z.object({
  url: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => v === "" || /^https:\/\/\S+$/.test(v), "Use a full https:// link")
    .transform((v) => v || null),
  text: z
    .string()
    .trim()
    .max(5000)
    .transform((v) => v || null),
});

/**
 * Submits (or resubmits) a task. Only for confirmed participants, while the task is open. A resubmission replaces a
 * pending, rejected or "changes requested" entry, up to the task's attempt limit; an accepted one is final.
 */
export async function submitTask(db: Db, userId: string, taskId: string, input: z.output<typeof submitInputSchema>, now: Date) {
  try {
    return await submitTaskTx(db, userId, taskId, input, now);
  } catch (err) {
    // Two first submissions at the same moment (a double tap, two tabs): the row lock can't cover a row that doesn't
    // exist yet, so the second one meets the one-per-person rule. The first one went in.
    const e = err as { code?: string; cause?: { code?: string } };
    if (e?.code === "23505" || e?.cause?.code === "23505") throw new UserFacingError("Your submission is already in. Refresh to see it.");
    throw err;
  }
}

async function submitTaskTx(db: Db, userId: string, taskId: string, input: z.output<typeof submitInputSchema>, now: Date) {
  return db.transaction(async (tx) => {
    const [task] = await tx
      .select({
        id: challenges.id,
        eventId: challenges.eventId,
        title: challenges.title,
        points: challenges.points,
        opensAt: challenges.opensAt,
        dueAt: challenges.dueAt,
        accepts: challenges.accepts,
        autoAccept: challenges.autoAccept,
        maxAttempts: challenges.maxAttempts,
        verify: challenges.verify,
        projectRepo: eventProjects.repo,
        eventEnds: events.endsAt,
      })
      .from(challenges)
      .innerJoin(events, eq(events.id, challenges.eventId))
      .leftJoin(eventProjects, eq(eventProjects.id, challenges.projectId))
      .where(eq(challenges.id, taskId))
      .limit(1);
    if (!task || !task.opensAt || task.opensAt > now) throw new UserFacingError("This task isn't open.");
    if (task.dueAt && task.dueAt <= now) throw new UserFacingError("The deadline for this task has passed.");
    const [reg] = await tx
      .select({ id: registrations.id })
      .from(registrations)
      .where(and(eq(registrations.eventId, task.eventId), eq(registrations.userId, userId), eq(registrations.status, "confirmed")))
      .limit(1);
    if (!reg) throw new UserFacingError("Only confirmed participants can submit.");

    const url = task.accepts.includes("link") ? input.url : null;
    const text = task.accepts.includes("text") ? input.text : null;
    if (!url && !text) throw new UserFacingError(task.accepts.includes("link") ? "Add the link to your work" : "Write your answer");

    let meta: SubmissionMeta | null = null;
    if (task.verify === "github_pr") {
      const pr = url ? parsePullRequestUrl(url) : null;
      if (!pr) throw new UserFacingError("Paste the link to your pull request, like https://github.com/owner/repo/pull/12");
      if (task.projectRepo && pr.repo !== task.projectRepo) throw new UserFacingError(`This task needs a pull request on ${task.projectRepo}`);
      meta = { verify: { kind: "github_pr", ok: true, checkedAt: now.toISOString(), checks: { isPullRequest: true, rightRepo: true } } };
    }

    const [existing] = await tx
      .select({ id: submissions.id, status: submissions.status, attempts: submissions.attempts })
      .from(submissions)
      .where(and(eq(submissions.challengeId, taskId), eq(submissions.userId, userId)))
      .for("update")
      .limit(1);
    if (existing?.status === "accepted") throw new UserFacingError("This one is already accepted. Nice work!");
    if (existing && existing.attempts >= task.maxAttempts) throw new UserFacingError(`You've used all ${task.maxAttempts} attempts for this task.`);

    const status = task.autoAccept ? ("accepted" as const) : ("pending" as const);
    const awarded = task.autoAccept ? task.points : null;
    const values = { url, text, status, awarded, meta, reviewNote: null, reviewedBy: null, reviewedAt: task.autoAccept ? now : null, updatedAt: now };
    const id = existing
      ? (await tx.update(submissions).set({ ...values, attempts: existing.attempts + 1 }).where(eq(submissions.id, existing.id)).returning({ id: submissions.id }))[0].id
      : (await tx.insert(submissions).values({ ...values, challengeId: taskId, userId }).returning({ id: submissions.id }))[0].id;

    if (task.autoAccept && task.points > 0) {
      await tx
        .insert(pointsLedger)
        .values({ eventId: task.eventId, userId, delta: task.points, reason: `Task: ${task.title}`.slice(0, 200), source: "submission", sourceId: id })
        .onConflictDoUpdate({ target: [pointsLedger.source, pointsLedger.sourceId], set: { delta: task.points } });
    }
    await audit(tx, { actorId: userId, action: "hub.task.submit", entity: "submission", entityId: id, after: { taskId, status } });
    return { status, resubmitted: Boolean(existing) };
  });
}

/* ───────────────────────── Review ───────────────────────── */

/** Submissions to review, oldest first; `status` filters (default: pending). */
export async function listSubmissions(db: DbOrTx, eventId: string, status: "pending" | "accepted" | "rejected" | "changes_requested" | "all" = "pending") {
  return db
    .select({
      id: submissions.id,
      status: submissions.status,
      url: submissions.url,
      text: submissions.text,
      awarded: submissions.awarded,
      attempts: submissions.attempts,
      reviewNote: submissions.reviewNote,
      meta: submissions.meta,
      updatedAt: submissions.updatedAt,
      taskId: challenges.id,
      taskTitle: challenges.title,
      taskPoints: challenges.points,
      userId: users.id,
      userName: users.name,
      userEmail: users.email,
    })
    .from(submissions)
    .innerJoin(challenges, eq(challenges.id, submissions.challengeId))
    .innerJoin(users, eq(users.id, submissions.userId))
    .where(and(eq(challenges.eventId, eventId), status === "all" ? undefined : eq(submissions.status, status)))
    .orderBy(status === "pending" ? asc(submissions.updatedAt) : desc(submissions.updatedAt))
    .limit(200);
}
export type ReviewRow = Awaited<ReturnType<typeof listSubmissions>>[number];

export const reviewInputSchema = z
  .object({
    decision: z.enum(["accept", "reject", "changes"]),
    awarded: z.number().int().min(0).max(10_000).nullable(),
    note: z.string().trim().max(500).default(""),
  })
  .superRefine((r, ctx) => {
    if (r.decision !== "accept" && !r.note) ctx.addIssue({ code: "custom", path: ["note"], message: "Tell them why, so they can fix it" });
  });

export async function reviewSubmission(db: Db, actorId: string, eventId: string, submissionId: string, input: z.output<typeof reviewInputSchema>, now: Date) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: submissions.id, userId: submissions.userId, status: submissions.status, points: challenges.points, title: challenges.title })
      .from(submissions)
      .innerJoin(challenges, and(eq(challenges.id, submissions.challengeId), eq(challenges.eventId, eventId)))
      .where(eq(submissions.id, submissionId))
      .for("update")
      .limit(1);
    if (!row) throw new UserFacingError("That submission no longer exists.");
    // Team members can take part too, but never mark their own work.
    if (row.userId === actorId) throw new UserFacingError("You can't review your own submission. Ask another organiser or mentor.");
    const status = input.decision === "accept" ? ("accepted" as const) : input.decision === "reject" ? ("rejected" as const) : ("changes_requested" as const);
    const awarded = status === "accepted" ? (input.awarded ?? row.points) : null;
    await tx
      .update(submissions)
      .set({ status, awarded, reviewNote: input.note || null, reviewedBy: actorId, reviewedAt: now, updatedAt: now })
      .where(eq(submissions.id, submissionId));
    if (status === "accepted") {
      await tx
        .insert(pointsLedger)
        .values({ eventId, userId: row.userId, delta: awarded!, reason: `Task: ${row.title}`.slice(0, 200), source: "submission", sourceId: submissionId, createdBy: actorId })
        .onConflictDoUpdate({ target: [pointsLedger.source, pointsLedger.sourceId], set: { delta: awarded!, createdBy: actorId } });
    } else {
      await tx.delete(pointsLedger).where(and(eq(pointsLedger.source, "submission"), eq(pointsLedger.sourceId, submissionId)));
    }
    await audit(tx, {
      actorId,
      action: "hub.submission.review",
      entity: "submission",
      entityId: submissionId,
      before: { status: row.status },
      after: { status, awarded },
    });
    return { status };
  });
}

/**
 * Tasks that have opened, with only what every participant can already see (no submissions, no names). Forky's chat
 * uses this, so nothing personal ever reaches the model.
 */
export async function listOpenedTasksPublic(db: DbOrTx, eventId: string, now: Date) {
  return db
    .select({ id: challenges.id, title: challenges.title, kind: challenges.kind, points: challenges.points, opensAt: challenges.opensAt, dueAt: challenges.dueAt })
    .from(challenges)
    .where(and(eq(challenges.eventId, eventId), sql`${challenges.opensAt} is not null and ${challenges.opensAt} <= ${now}`))
    .orderBy(sql`${challenges.dueAt} asc nulls last`, asc(challenges.sortOrder))
    .limit(MAX_TASKS);
}
