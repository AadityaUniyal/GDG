"use server";

import { revalidatePath } from "next/cache";
import { updatePublicTags } from "@gdg/core/lib/public-cache";
import { actionError, type ActionState } from "@gdg/core/lib/action-state";
import { requirePermission } from "@gdg/core/lib/auth/rbac";
import { db } from "@gdg/core/lib/db";
import { fromZonedInput } from "@gdg/core/lib/time";
import { createOpening, deleteOpening, openingInputSchema, setOpeningOpen } from "./openings";

async function refresh() {
  revalidatePath("/admin/openings");
  await updatePublicTags("openings");
}

export async function createOpeningAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user } = await requirePermission("roles:manage");
    const str = (k: string) => String(fd.get(k) ?? "");
    const parsed = openingInputSchema.safeParse({
      title: str("title"),
      domain: str("domain"),
      description: str("description"),
      applyUrl: str("applyUrl"),
      closesAt: fromZonedInput(str("closesAt")),
    });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
      return { ok: false, message: "Check the highlighted fields.", fieldErrors };
    }
    if (parsed.data.closesAt && parsed.data.closesAt <= new Date()) {
      return { ok: false, message: "Check the highlighted fields.", fieldErrors: { closesAt: "The closing time has already passed" } };
    }
    await createOpening(db, user.id, parsed.data);
    await refresh();
    return { ok: true, message: "Posted. It shows in “Want in?” on the Team page now." };
  } catch (err) {
    return actionError(err, "create opening");
  }
}

export async function setOpeningOpenAction(id: string, isOpen: boolean): Promise<ActionState> {
  try {
    const { user } = await requirePermission("roles:manage");
    await setOpeningOpen(db, user.id, id, isOpen);
    await refresh();
    return { ok: true, message: isOpen ? "Reopened." : "Closed." };
  } catch (err) {
    return actionError(err, "toggle opening");
  }
}

export async function deleteOpeningAction(id: string): Promise<ActionState> {
  try {
    const { user } = await requirePermission("roles:manage");
    await deleteOpening(db, user.id, id);
    await refresh();
    return { ok: true, message: "Deleted." };
  } catch (err) {
    return actionError(err, "delete opening");
  }
}
