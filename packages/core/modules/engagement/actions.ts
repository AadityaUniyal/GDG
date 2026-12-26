"use server";

import { revalidatePath } from "next/cache";
import { updatePublicTags } from "@gdg/core/lib/public-cache";
import { ForbiddenError, requirePermission } from "@gdg/core/lib/auth/rbac";
import { requireUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { eventTags } from "@gdg/core/modules/events/cached";
import { addResource, removeResource, ResourceError, resourceInputSchema } from "./resources";
import { FeedbackError, feedbackInputSchema, submitFeedback } from "./feedback";
import { addSession, removeSession, sessionInputSchema } from "./agenda";
import { setSessionDone } from "./progress";
import { fromZonedInput } from "@gdg/core/lib/time";
import { rethrowNextError } from "@gdg/core/lib/action-state";

export type EngagementActionState = { ok: true; message: string } | { ok: false; message: string } | null;

function fail(err: unknown): EngagementActionState {
  rethrowNextError(err);
  if (err instanceof ForbiddenError) return { ok: false, message: "You don't have permission to do that." };
  if (err instanceof ResourceError || err instanceof FeedbackError) return { ok: false, message: err.message };
  console.error("engagement action failed", err);
  return { ok: false, message: "Something went wrong. Please try again." };
}

export async function addResourceAction(eventId: string, _prev: EngagementActionState, fd: FormData): Promise<EngagementActionState> {
  try {
    const { user } = await requirePermission("events:manage");
    const parsed = resourceInputSchema.safeParse({ kind: fd.get("kind"), title: fd.get("title"), url: String(fd.get("url") ?? "").trim() });
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the fields" };
    const { slug } = await addResource(db, user.id, eventId, parsed.data);
    await updatePublicTags(eventTags.bySlug(slug), eventTags.list);
    return { ok: true, message: "Added." };
  } catch (err) {
    return fail(err);
  }
}

export async function removeResourceAction(eventId: string, resourceId: string): Promise<EngagementActionState> {
  try {
    const { user } = await requirePermission("events:manage");
    const { slug } = await removeResource(db, user.id, eventId, resourceId);
    if (slug) await updatePublicTags(eventTags.bySlug(slug), eventTags.list);
    return { ok: true, message: "Removed." };
  } catch (err) {
    return fail(err);
  }
}

export async function addSessionAction(eventId: string, timeZone: string, _prev: EngagementActionState, fd: FormData): Promise<EngagementActionState> {
  try {
    const { user } = await requirePermission("events:manage");
    const str = (k: string) => String(fd.get(k) ?? "");
    const parsed = sessionInputSchema.safeParse({
      title: str("title"),
      description: str("description"),
      room: str("room"),
      startsAt: fromZonedInput(str("startsAt"), timeZone) ?? undefined,
      endsAt: fromZonedInput(str("endsAt"), timeZone) ?? undefined,
      speakers: str("speakers"),
    });
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the fields" };
    const { slug } = await addSession(db, user.id, eventId, parsed.data);
    await updatePublicTags(eventTags.bySlug(slug));
    return { ok: true, message: "Session added." };
  } catch (err) {
    return fail(err);
  }
}

export async function removeSessionAction(eventId: string, sessionId: string): Promise<EngagementActionState> {
  try {
    const { user } = await requirePermission("events:manage");
    const { slug } = await removeSession(db, user.id, eventId, sessionId);
    if (slug) await updatePublicTags(eventTags.bySlug(slug));
    return { ok: true, message: "Removed." };
  } catch (err) {
    return fail(err);
  }
}

export async function submitFeedbackAction(registrationId: string, _prev: EngagementActionState, fd: FormData): Promise<EngagementActionState> {
  try {
    const user = await requireUser();
    const parsed = feedbackInputSchema.safeParse({
      rating: fd.get("rating") ?? "",
      wouldReturn: fd.get("wouldReturn") ?? "",
      comment: String(fd.get("comment") ?? ""),
    });
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check your answers" };
    const { created } = await submitFeedback(db, user.id, registrationId, parsed.data, new Date());
    // The dashboard's "rate your event" prompt and the ticket's form both depend on this answer.
    revalidatePath("/app");
    revalidatePath(`/app/tickets/${registrationId}`);
    return { ok: true, message: created ? "Thanks! The organisers read every answer." : "You already sent feedback for this one. Thanks!" };
  } catch (err) {
    return fail(err);
  }
}

export async function setSessionDoneAction(registrationId: string, sessionId: string, done: boolean): Promise<EngagementActionState> {
  try {
    const user = await requireUser();
    await setSessionDone(db, user.id, registrationId, sessionId, done, new Date());
    // Re-render the ticket so the checklist's server props match what was saved (otherwise the optimistic tick snaps back).
    revalidatePath(`/app/tickets/${registrationId}`);
    return { ok: true, message: done ? "Nice, ticked off." : "Unticked." };
  } catch (err) {
    return fail(err);
  }
}
