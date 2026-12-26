"use server";

import { redirect } from "next/navigation";
import { updatePublicTags } from "@gdg/core/lib/public-cache";
import { db } from "@gdg/core/lib/db";
import { requireUser } from "@gdg/core/lib/auth/session";
import { eventTags } from "@gdg/core/modules/events/cached";
import { kickOutbox } from "@gdg/core/modules/notifications";
import { cancel, register } from "./commands";
import { RegistrationError } from "./errors";
import { rethrowNextError } from "@gdg/core/lib/action-state";

export type ActionState =
  | { ok: true; message: string; celebrate?: boolean }
  | { ok: false; message: string; fieldErrors?: Record<string, string> }
  | null;

/**
 * Server action behind the Register button. Phase 1 adds: captcha verification and a
 * per-user rate limit BEFORE calling `register` (never inside its transaction).
 */
export async function registerAction(eventId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const answers: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("q:")) continue;
    answers[key.slice(2)] = String(value); // checkbox "on" is turned into true by the form's own schema
  }

  let passHref: string;
  try {
    const result = await register(db, {
      eventId,
      userId: user.id,
      answers,
      source: String(formData.get("source") ?? "") || null,
      formDone: formData.get("formDone") === "on",
    });
    // Read-your-own-write: the seat count updates on the next render, as it does after a cancel.
    await updatePublicTags(eventTags.seats(eventId));
    if (result.outcome !== "already_registered") kickOutbox();
    if (result.outcome === "waitlisted" || (result.outcome === "already_registered" && result.status !== "confirmed")) {
      const message =
        result.outcome === "waitlisted" ? "The event is full, so you're on the waitlist. We'll email you if a seat frees up." : "You're already on the waitlist. We'll email you if a seat frees up.";
      return { ok: true, message };
    }
    // A confirmed seat goes straight to the person's new GDG Pass; the dashboard leads on to the event portal.
    passHref = `/app/tickets/${result.registrationId}${result.outcome === "confirmed" ? "?welcome=1" : ""}`;
  } catch (err) {
    rethrowNextError(err);
    if (err instanceof RegistrationError) {
      const fieldErrors: Record<string, string> = {};
      if (err.code === "invalid_answers" && Array.isArray(err.details)) {
        for (const issue of err.details as { path: PropertyKey[]; message: string }[]) {
          fieldErrors[String(issue.path[0])] = issue.message;
        }
      }
      return { ok: false, message: err.message, fieldErrors };
    }
    console.error("registerAction failed", err);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
  redirect(passHref);
}

export async function cancelAction(registrationId: string, eventId: string): Promise<ActionState> {
  const user = await requireUser();
  try {
    await cancel(db, { registrationId, userId: user.id });
    // Runs in GDG Pass, so the public site's seat count has to be cleared over there too.
    await updatePublicTags(eventTags.seats(eventId));
    kickOutbox();
    return { ok: true, message: "Registration cancelled." };
  } catch (err) {
    rethrowNextError(err);
    if (err instanceof RegistrationError) return { ok: false, message: err.message };
    console.error("cancelAction failed", err);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}
