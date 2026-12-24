"use server";
/**
 * Server actions for managing an event hub. The same actions serve the Console (/admin/events/[id]/hub) and the
 * hub's own Organise page, so chapter leads and event-only organisers/mentors use one code path. Each re-checks
 * permission with `requireHubStaff`; hiding a button is not authorisation.
 */
import { revalidatePath } from "next/cache";
import { actionError, type ActionState } from "@gdg/core/lib/action-state";
import { db } from "@gdg/core/lib/db";
import { fromZonedInput } from "@gdg/core/lib/time";
import { requireHubStaff } from "./auth";
import { addStaff, dayInputSchema, newsInputSchema, postNews, removeDay, removeNews, removeStaff, saveDay, sessionHubInputSchema, staffInputSchema, updateSessionHub } from "./manage";
import { addProjects, moveProject, projectEditSchema, refreshProject, removeProject, updateProject } from "./projects";
import { createTask, removeTask, reviewInputSchema, reviewSubmission, setTaskOpen, taskInputSchema, updateTask } from "./tasks";
import { giveManualPoints, manualPointsSchema, removeManualPoints } from "./points";

const TZ = "Asia/Kolkata";

/** The hub and its Console page render per request; refresh both after a change. */
function refresh(eventId: string, slug: string) {
  revalidatePath(`/e/${slug}`, "layout");
  revalidatePath(`/admin/events/${eventId}/hub`);
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const on = (fd: FormData, k: string) => fd.get(k) === "on";
const firstIssue = (issues: { message: string }[]) => ({ ok: false, message: issues[0]?.message ?? "Check the fields" }) as const;

/* Staff */

export async function addStaffAction(eventId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    const parsed = staffInputSchema.safeParse({ email: str(fd, "email"), role: str(fd, "role") });
    if (!parsed.success) return firstIssue(parsed.error.issues);
    const name = await addStaff(db, user.id, eventId, parsed.data);
    refresh(eventId, slug);
    return { ok: true, message: `${name} is now ${parsed.data.role === "organiser" ? "an organiser" : "a mentor"} for this event.` };
  } catch (err) {
    return actionError(err, "hub staff add");
  }
}

export async function removeStaffAction(eventId: string, userId: string): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    await removeStaff(db, user.id, eventId, userId);
    refresh(eventId, slug);
    return { ok: true, message: "Removed." };
  } catch (err) {
    return actionError(err, "hub staff remove");
  }
}

/* Day banners */

export async function saveDayAction(eventId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    // The add form sends one "slotDay" select ("before", "after" or "day:YYYY-MM-DD"); edit forms send slot + day.
    const combined = str(fd, "slotDay");
    const slot = combined ? (combined.startsWith("day:") ? "day" : combined) : str(fd, "slot");
    const day = combined.startsWith("day:") ? combined.slice(4) : str(fd, "day");
    const parsed = dayInputSchema.safeParse({
      slot,
      day: slot === "day" ? day || null : null,
      stage: str(fd, "stage"),
      headline: str(fd, "headline"),
      bodyMd: str(fd, "bodyMd"),
      mood: str(fd, "mood") || undefined,
      colour: str(fd, "colour") || undefined,
      ctaLabel: str(fd, "ctaLabel"),
      ctaTarget: str(fd, "ctaTarget"),
    });
    if (!parsed.success) return firstIssue(parsed.error.issues);
    await saveDay(db, user.id, eventId, parsed.data);
    refresh(eventId, slug);
    return { ok: true, message: "Banner saved." };
  } catch (err) {
    return actionError(err, "hub day save");
  }
}

export async function removeDayAction(eventId: string, dayId: string): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    await removeDay(db, user.id, eventId, dayId);
    refresh(eventId, slug);
    return { ok: true, message: "Removed." };
  } catch (err) {
    return actionError(err, "hub day remove");
  }
}

/* Sessions */

export async function updateSessionHubAction(eventId: string, sessionId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    const parsed = sessionHubInputSchema.safeParse({ meet: str(fd, "meet"), recordingUrl: str(fd, "recordingUrl"), live: str(fd, "live") || "auto" });
    if (!parsed.success) return firstIssue(parsed.error.issues);
    const { notified } = await updateSessionHub(db, user.id, eventId, sessionId, parsed.data);
    refresh(eventId, slug);
    return { ok: true, message: notified ? "Saved. Participants see a pinned note about the new link." : "Saved." };
  } catch (err) {
    return actionError(err, "hub session update");
  }
}

/* Projects */

export async function addProjectsAction(eventId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    const res = await addProjects(db, user.id, eventId, str(fd, "repos"), str(fd, "issueLabel"));
    refresh(eventId, slug);
    const parts = [`Added ${res.added} project${res.added === 1 ? "" : "s"}.`];
    if (res.skipped) parts.push(`${res.skipped} already listed.`);
    if (res.invalid.length) parts.push(`Not GitHub repos: ${res.invalid.slice(0, 3).join(", ")}.`);
    if (res.failed.length) parts.push(`Couldn't read ${res.failed.map((f) => f.repo).join(", ")} from GitHub (${res.failed[0].message}).`);
    return { ok: res.failed.length === 0 && res.invalid.length === 0, message: parts.join(" ") };
  } catch (err) {
    return actionError(err, "hub projects add");
  }
}

export async function updateProjectAction(eventId: string, projectId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    const parsed = projectEditSchema.safeParse({
      notesMd: str(fd, "notesMd"),
      setupMd: str(fd, "setupMd"),
      tags: str(fd, "tags"),
      difficulty: str(fd, "difficulty"),
      issueLabel: str(fd, "issueLabel"),
      hidden: on(fd, "hidden"),
    });
    if (!parsed.success) return firstIssue(parsed.error.issues);
    await updateProject(db, user.id, eventId, projectId, parsed.data);
    refresh(eventId, slug);
    return { ok: true, message: "Saved." };
  } catch (err) {
    return actionError(err, "hub project update");
  }
}

export async function refreshProjectAction(eventId: string, projectId: string): Promise<ActionState> {
  try {
    const { slug } = await requireHubStaff(eventId, "edit");
    const res = await refreshProject(db, projectId);
    refresh(eventId, slug);
    return res.ok ? { ok: true, message: "Fresh from GitHub." } : { ok: false, message: res.message ?? "Couldn't refresh" };
  } catch (err) {
    return actionError(err, "hub project refresh");
  }
}

export async function moveProjectAction(eventId: string, projectId: string, direction: "up" | "down"): Promise<ActionState> {
  try {
    const { slug } = await requireHubStaff(eventId, "edit");
    await moveProject(db, eventId, projectId, direction);
    refresh(eventId, slug);
    return { ok: true, message: "Moved." };
  } catch (err) {
    return actionError(err, "hub project move");
  }
}

export async function removeProjectAction(eventId: string, projectId: string): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    await removeProject(db, user.id, eventId, projectId);
    refresh(eventId, slug);
    return { ok: true, message: "Removed." };
  } catch (err) {
    return actionError(err, "hub project remove");
  }
}

/* Tasks */

function parseTask(fd: FormData) {
  const pts = str(fd, "points").trim();
  const attempts = str(fd, "maxAttempts").trim();
  const publish = str(fd, "publish"); // "draft" | "now" | "at"
  const opensAt = publish === "now" ? new Date() : publish === "at" ? fromZonedInput(str(fd, "opensAt"), TZ) : null;
  return taskInputSchema.safeParse({
    title: str(fd, "title"),
    bodyMd: str(fd, "bodyMd"),
    points: pts === "" ? Number.NaN : Number(pts),
    kind: str(fd, "kind") || "report",
    opensAt,
    dueAt: fromZonedInput(str(fd, "dueAt"), TZ),
    acceptsLink: on(fd, "acceptsLink"),
    acceptsText: on(fd, "acceptsText"),
    autoAccept: on(fd, "autoAccept"),
    maxAttempts: attempts === "" ? 3 : Number(attempts),
    projectId: str(fd, "projectId") || null,
    verifyPr: on(fd, "verifyPr"),
  });
}

export async function saveTaskAction(eventId: string, taskId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    const parsed = parseTask(fd);
    if (!parsed.success) return firstIssue(parsed.error.issues);
    if (taskId) await updateTask(db, user.id, eventId, taskId, parsed.data);
    else await createTask(db, user.id, eventId, parsed.data);
    refresh(eventId, slug);
    return { ok: true, message: taskId ? "Task saved." : parsed.data.opensAt ? "Task added." : "Draft saved. Publish it when you're ready." };
  } catch (err) {
    return actionError(err, "hub task save");
  }
}

export async function setTaskOpenAction(eventId: string, taskId: string, open: boolean): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    await setTaskOpen(db, user.id, eventId, taskId, open);
    refresh(eventId, slug);
    return { ok: true, message: open ? "Published: participants can see it now." : "Hidden again." };
  } catch (err) {
    return actionError(err, "hub task open");
  }
}

export async function removeTaskAction(eventId: string, taskId: string): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    await removeTask(db, user.id, eventId, taskId);
    refresh(eventId, slug);
    return { ok: true, message: "Removed." };
  } catch (err) {
    return actionError(err, "hub task remove");
  }
}

/* Review (mentors too) */

export async function reviewAction(eventId: string, submissionId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "review");
    const awarded = str(fd, "awarded").trim();
    const parsed = reviewInputSchema.safeParse({
      decision: str(fd, "decision"),
      awarded: awarded === "" ? null : Number(awarded),
      note: str(fd, "note"),
    });
    if (!parsed.success) return firstIssue(parsed.error.issues);
    const { status } = await reviewSubmission(db, user.id, eventId, submissionId, parsed.data, new Date());
    refresh(eventId, slug);
    return { ok: true, message: status === "accepted" ? "Accepted, points given." : status === "rejected" ? "Rejected." : "Sent back for changes." };
  } catch (err) {
    return actionError(err, "hub review");
  }
}

export async function giveManualPointsAction(eventId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "review");
    const delta = str(fd, "delta").trim();
    const parsed = manualPointsSchema.safeParse({ email: str(fd, "email"), delta: delta === "" ? Number.NaN : Number(delta), reason: str(fd, "reason") });
    if (!parsed.success) return firstIssue(parsed.error.issues);
    const name = await giveManualPoints(db, user.id, eventId, parsed.data);
    refresh(eventId, slug);
    return { ok: true, message: `${parsed.data.delta > 0 ? "Gave" : "Took"} ${Math.abs(parsed.data.delta)} points ${parsed.data.delta > 0 ? "to" : "from"} ${name}.` };
  } catch (err) {
    return actionError(err, "hub manual points");
  }
}

export async function removeManualPointsAction(eventId: string, ledgerId: string): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "review");
    await removeManualPoints(db, user.id, eventId, ledgerId);
    refresh(eventId, slug);
    return { ok: true, message: "Removed." };
  } catch (err) {
    return actionError(err, "hub manual points remove");
  }
}

/* Announcements */

export async function postNewsAction(eventId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    const parsed = newsInputSchema.safeParse({ title: str(fd, "title"), body: str(fd, "body"), tone: str(fd, "tone") || "info", pinned: on(fd, "pinned") });
    if (!parsed.success) return firstIssue(parsed.error.issues);
    await postNews(db, user.id, eventId, parsed.data);
    refresh(eventId, slug);
    return { ok: true, message: "Posted to the hub." };
  } catch (err) {
    return actionError(err, "hub news post");
  }
}

export async function removeNewsAction(eventId: string, newsId: string): Promise<ActionState> {
  try {
    const { user, slug } = await requireHubStaff(eventId, "edit");
    await removeNews(db, user.id, eventId, newsId);
    refresh(eventId, slug);
    return { ok: true, message: "Removed." };
  } catch (err) {
    return actionError(err, "hub news remove");
  }
}
