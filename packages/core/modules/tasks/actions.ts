"use server";

import { revalidatePath } from "next/cache";
import type { TaskStatus } from "@gdg/core/db/schema";
import { actionError, type ActionState } from "@gdg/core/lib/action-state";
import { can } from "@gdg/core/lib/auth/permissions";
import { requirePermission } from "@gdg/core/lib/auth/rbac";
import { db } from "@gdg/core/lib/db";
import { fromZonedInput } from "@gdg/core/lib/time";
import { createTask, deleteTask, moveTask, TASK_STATUSES, taskSchema } from "./service";

const UUID = /^[0-9a-f-]{36}$/i;
const isStatus = (v: unknown): v is TaskStatus => (TASK_STATUSES as readonly unknown[]).includes(v);

export async function createTaskAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user } = await requirePermission("tasks:manage");
    const str = (k: string) => String(fd.get(k) ?? "").trim();
    const parsed = taskSchema.safeParse({
      title: str("title"),
      notes: str("notes"),
      priority: str("priority") || "2",
      assigneeId: str("assigneeId") || null,
      eventId: str("eventId") || null,
      dueAt: str("dueAt") ? fromZonedInput(str("dueAt"), "Asia/Kolkata") : null,
    });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
      return { ok: false, message: "Check the highlighted fields.", fieldErrors };
    }
    await createTask(db, user.id, parsed.data);
    revalidatePath("/admin/tasks");
    return { ok: true, message: "Task added." };
  } catch (err) {
    return actionError(err, "create task");
  }
}

export async function moveTaskAction(id: string, status: TaskStatus): Promise<ActionState> {
  try {
    const { user, roles } = await requirePermission("admin:access");
    if (!UUID.test(id) || !isStatus(status)) return { ok: false, message: "Invalid request." };
    await moveTask(db, { id: user.id, canManage: can(roles, "tasks:manage") }, id, status);
    revalidatePath("/admin/tasks");
    return { ok: true, message: "Moved." };
  } catch (err) {
    return actionError(err, "move task");
  }
}

export async function deleteTaskAction(id: string): Promise<ActionState> {
  try {
    const { user } = await requirePermission("tasks:manage");
    if (!UUID.test(id)) return { ok: false, message: "Invalid request." };
    await deleteTask(db, user.id, id);
    revalidatePath("/admin/tasks");
    return { ok: true, message: "Deleted." };
  } catch (err) {
    return actionError(err, "delete task");
  }
}
