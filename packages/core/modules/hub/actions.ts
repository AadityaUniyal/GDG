"use server";
/** Participant actions in the event hub. Each checks the person's own confirmed registration on the server. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionError, type ActionState } from "@gdg/core/lib/action-state";
import { requireUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { AttendanceError, markAttendance } from "./attendance";
import { submitInputSchema, submitTask } from "./tasks";
import { PassCheckError, verifyPassAndJoin } from "./verify";

export type HubActionState = ActionState;

/** "I'm here" for a live online session. Used with useActionState; the previous state is not needed. */
export async function markAttendanceAction(slug: string, sessionId: string): Promise<HubActionState> {
  try {
    const user = await requireUser();
    const result = await markAttendance(db, user.id, sessionId, new Date());
    revalidatePath(`/e/${slug}`, "layout");
    return { ok: true, message: result === "marked" ? "You're marked as here. Enjoy the session!" : "You're already marked as here." };
  } catch (err) {
    if (err instanceof AttendanceError) return { ok: false, message: err.message };
    return actionError(err, "hub attendance");
  }
}

/**
 * "Verify and join": checks the person's GDG Pass for this session on the server, records the verified join (it counts
 * as attendance), then sends them into the call. Used with useActionState; on success it redirects instead of returning.
 */
export async function verifyAndJoinAction(slug: string, sessionId: string): Promise<HubActionState> {
  let link: string;
  try {
    const user = await requireUser();
    link = await verifyPassAndJoin(db, user.id, sessionId, new Date());
  } catch (err) {
    if (err instanceof PassCheckError) return { ok: false, message: err.message };
    return actionError(err, "hub verify pass");
  }
  revalidatePath(`/e/${slug}`, "layout");
  redirect(link);
}

export async function submitTaskAction(slug: string, taskId: string, _prev: HubActionState, fd: FormData): Promise<HubActionState> {
  try {
    const user = await requireUser();
    const parsed = submitInputSchema.safeParse({ url: String(fd.get("url") ?? ""), text: String(fd.get("text") ?? "") });
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check your answer" };
    const res = await submitTask(db, user.id, taskId, parsed.data, new Date());
    revalidatePath(`/e/${slug}`, "layout");
    if (res.status === "accepted") return { ok: true, message: "Accepted! Your points are on the board." };
    return { ok: true, message: res.resubmitted ? "Updated. An organiser will review it." : "Submitted. An organiser will review it." };
  } catch (err) {
    return actionError(err, "hub task submit");
  }
}
