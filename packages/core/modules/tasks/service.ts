import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { events, tasks, userRoles, users, type TaskStatus } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db, DbOrTx } from "@gdg/core/lib/db/types";
import { UserFacingError } from "@gdg/core/lib/errors";

export const TASK_STATUSES = ["todo", "doing", "done"] as const satisfies readonly TaskStatus[];

export const taskSchema = z.object({
  title: z.string().trim().min(2, "At least 2 characters").max(140, "Keep it under 140 characters"),
  notes: z.string().trim().max(1000, "Keep notes under 1000 characters"),
  priority: z.coerce.number().int().min(1).max(3),
  assigneeId: z.string().min(1).nullable(),
  eventId: z.string().uuid().nullable(),
  dueAt: z.date().nullable(),
});
export type TaskInput = z.infer<typeof taskSchema>;

export async function listBoard(db: DbOrTx) {
  return db
    .select({
      id: tasks.id,
      title: tasks.title,
      notes: tasks.notes,
      status: tasks.status,
      priority: tasks.priority,
      dueAt: tasks.dueAt,
      assigneeId: tasks.assigneeId,
      assignee: users.name,
      eventTitle: events.title,
      updatedAt: tasks.updatedAt,
    })
    .from(tasks)
    .leftJoin(users, eq(users.id, tasks.assigneeId))
    .leftJoin(events, eq(events.id, tasks.eventId))
    // Done cards older than 14 days drop off the board; they stay in the database and audit log.
    .where(or(inArray(tasks.status, ["todo", "doing"]), sql`${tasks.updatedAt} > now() - interval '14 days'`))
    .orderBy(asc(tasks.priority), sql`${tasks.dueAt} asc nulls last`, asc(tasks.createdAt));
}

/** People a task can be assigned to: anyone holding a staff role. */
export async function listAssignees(db: DbOrTx) {
  return db
    .selectDistinct({ id: users.id, name: users.name })
    .from(userRoles)
    .innerJoin(users, eq(users.id, userRoles.userId))
    .where(and(inArray(userRoles.role, ["volunteer", "core", "event_head", "lead", "faculty", "admin"]), isNull(users.deletedAt)))
    .orderBy(users.name);
}

export async function createTask(db: Db, actorId: string, input: TaskInput) {
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(tasks).values({ ...input, createdBy: actorId }).returning({ id: tasks.id });
    await audit(tx, { actorId, action: "tasks.create", entity: "task", entityId: row.id, after: input });
    return row.id;
  });
}

/**
 * Moves a card. Managers move anything; other staff move only cards assigned to them
 * or unassigned ones (picking one up assigns it to them).
 */
export async function moveTask(db: Db, actor: { id: string; canManage: boolean }, id: string, status: TaskStatus) {
  return db.transaction(async (tx) => {
    const [task] = await tx.select({ assigneeId: tasks.assigneeId, status: tasks.status }).from(tasks).where(eq(tasks.id, id)).limit(1);
    if (!task) throw new UserFacingError("That task no longer exists.");
    if (!actor.canManage && task.assigneeId && task.assigneeId !== actor.id) {
      throw new UserFacingError("This task is assigned to someone else.");
    }
    const assigneeId = task.assigneeId ?? (status !== "todo" ? actor.id : null);
    await tx.update(tasks).set({ status, assigneeId }).where(eq(tasks.id, id));
    await audit(tx, { actorId: actor.id, action: "tasks.move", entity: "task", entityId: id, before: { status: task.status }, after: { status, assigneeId } });
  });
}

export async function deleteTask(db: Db, actorId: string, id: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx.delete(tasks).where(eq(tasks.id, id)).returning({ title: tasks.title });
    if (row) await audit(tx, { actorId, action: "tasks.delete", entity: "task", entityId: id, before: row });
  });
}
