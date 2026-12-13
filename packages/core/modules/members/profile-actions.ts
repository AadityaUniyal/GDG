"use server";

import { revalidatePath } from "next/cache";
import { actionError, type ActionState } from "@gdg/core/lib/action-state";
import { requireUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { profileSchema, upsertProfile } from "./profile";

export async function saveProfileAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const str = (k: string) => String(fd.get(k) ?? "");
    const parsed = profileSchema.safeParse({
      handle: str("handle"),
      program: str("program"),
      gradYear: str("gradYear"),
      bio: str("bio"),
      githubUrl: str("githubUrl"),
      linkedinUrl: str("linkedinUrl"),
      websiteUrl: str("websiteUrl"),
      isPublic: fd.get("isPublic") === "on",
    });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
      return { ok: false, message: "Check the highlighted fields.", fieldErrors };
    }
    await upsertProfile(db, user.id, parsed.data);
    revalidatePath("/app/profile");
    return { ok: true, message: "Profile saved." };
  } catch (err) {
    return actionError(err, "save profile");
  }
}
