"use server";

import { revalidatePath } from "next/cache";
import { updatePublicTags } from "@gdg/core/lib/public-cache";
import { actionError, type ActionState } from "@gdg/core/lib/action-state";
import { requirePermission } from "@gdg/core/lib/auth/rbac";
import { requireUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getProfile } from "@gdg/core/modules/members/profile";
import { createProject, deleteProject, projectInputSchema, setProjectHidden, updateProject } from "./projects";

function parse(fd: FormData) {
  const str = (k: string) => String(fd.get(k) ?? "");
  return projectInputSchema.safeParse({
    title: str("title"),
    summary: str("summary"),
    repoUrl: str("repoUrl"),
    demoUrl: str("demoUrl"),
    eventId: str("eventId"),
    tech: str("tech"),
    isPublished: fd.get("isPublished") === "on",
  });
}

async function refresh(userId: string) {
  const profile = await getProfile(db, userId);
  revalidatePath("/app/projects");
  await updatePublicTags("showcase", ...(profile?.handle ? [`profile:${profile.handle}`] : []));
}

function invalid(issues: { path: PropertyKey[]; message: string }[]): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const i of issues) fieldErrors[String(i.path[0])] ??= i.message;
  return { ok: false, message: "Check the highlighted fields.", fieldErrors };
}

/** Create when projectId is null, otherwise update (owner only). */
export async function saveProjectAction(projectId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const parsed = parse(fd);
    if (!parsed.success) return invalid(parsed.error.issues);
    if (projectId) await updateProject(db, user.id, projectId, parsed.data);
    else await createProject(db, user.id, parsed.data);
    await refresh(user.id);
    return { ok: true, message: projectId ? "Saved." : "Added. Nice work!" };
  } catch (err) {
    return actionError(err, "save project");
  }
}

export async function deleteProjectAction(projectId: string): Promise<ActionState> {
  try {
    const user = await requireUser();
    await deleteProject(db, user.id, projectId);
    await refresh(user.id);
    return { ok: true, message: "Deleted." };
  } catch (err) {
    return actionError(err, "delete project");
  }
}

export async function setProjectHiddenAction(projectId: string, hidden: boolean): Promise<ActionState> {
  try {
    const { user } = await requirePermission("events:manage");
    await setProjectHidden(db, user.id, projectId, hidden);
    revalidatePath("/admin/projects");
    await updatePublicTags("showcase");
    return { ok: true, message: hidden ? "Hidden from the showcase." : "Visible again." };
  } catch (err) {
    return actionError(err, "moderate project");
  }
}
