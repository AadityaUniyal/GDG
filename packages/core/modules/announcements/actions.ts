"use server";

import { revalidatePath } from "next/cache";
import { actionError, type ActionState } from "@gdg/core/lib/action-state";
import { requirePermission } from "@gdg/core/lib/auth/rbac";
import { db } from "@gdg/core/lib/db";
import { fromZonedInput } from "@gdg/core/lib/time";
import { announcementSchema, createAnnouncement, deleteAnnouncement, setPublished } from "./service";

const UUID = /^[0-9a-f-]{36}$/i;

// The member app reads announcements per request (it's session-bound), so only the admin list needs refreshing.
function refresh() {
  revalidatePath("/admin/announcements");
}

export async function createAnnouncementAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user } = await requirePermission("announcements:manage");
    const expires = String(fd.get("expiresAt") ?? "");
    const parsed = announcementSchema.safeParse({
      title: String(fd.get("title") ?? ""),
      body: String(fd.get("body") ?? ""),
      audience: fd.get("audience"),
      tone: fd.get("tone"),
      pinned: fd.get("pinned") === "on",
      publish: fd.get("intent") === "publish",
      expiresAt: expires ? fromZonedInput(expires, "Asia/Kolkata") : null,
    });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
      return { ok: false, message: "Check the highlighted fields.", fieldErrors };
    }
    if (expires && !parsed.data.expiresAt) {
      return { ok: false, message: "Check the highlighted fields.", fieldErrors: { expiresAt: "Pick a valid date and time" } };
    }
    if (parsed.data.expiresAt && parsed.data.expiresAt <= new Date()) {
      return { ok: false, message: "Check the highlighted fields.", fieldErrors: { expiresAt: "The expiry time has already passed" } };
    }
    await createAnnouncement(db, user.id, parsed.data);
    refresh();
    return { ok: true, message: parsed.data.publish ? "Published. Members see it now." : "Saved as a draft." };
  } catch (err) {
    return actionError(err, "create announcement");
  }
}

export async function publishAnnouncementAction(id: string, publish: boolean): Promise<ActionState> {
  try {
    const { user } = await requirePermission("announcements:manage");
    if (!UUID.test(id)) return { ok: false, message: "Invalid request." };
    await setPublished(db, user.id, id, publish);
    refresh();
    return { ok: true, message: publish ? "Published." : "Moved back to drafts." };
  } catch (err) {
    return actionError(err, "publish announcement");
  }
}

export async function deleteAnnouncementAction(id: string): Promise<ActionState> {
  try {
    const { user } = await requirePermission("announcements:manage");
    if (!UUID.test(id)) return { ok: false, message: "Invalid request." };
    await deleteAnnouncement(db, user.id, id);
    refresh();
    return { ok: true, message: "Deleted." };
  } catch (err) {
    return actionError(err, "delete announcement");
  }
}
