"use server";

import { updatePublicTags } from "@gdg/core/lib/public-cache";
import { ForbiddenError, requirePermission } from "@gdg/core/lib/auth/rbac";
import { db } from "@gdg/core/lib/db";
import { eventTags } from "@gdg/core/modules/events/cached";
import { kickOutbox } from "@gdg/core/modules/notifications";
import { searchForCheckIn } from "./admin-queries";
import { checkIn, checkInById, undoCheckIn, type CheckInResult } from "./checkin";
import { adminCancel } from "./commands";
import { RegistrationError } from "./errors";
import { rethrowNextError } from "@gdg/core/lib/action-state";

export type ScanResult = (CheckInResult & { ok: true }) | { ok: false; message: string };

function denied(err: unknown): { ok: false; message: string } {
  rethrowNextError(err);
  if (err instanceof ForbiddenError) return { ok: false, message: "You don't have permission to check people in." };
  console.error("check-in action failed", err);
  return { ok: false, message: "Something went wrong. Try again or use manual search." };
}

export async function scanTicketAction(eventId: string, ticketCode: string): Promise<ScanResult> {
  try {
    const { user } = await requirePermission("checkin");
    return { ok: true, ...(await checkIn(db, { eventId, ticketCode, staffId: user.id })) };
  } catch (err) {
    return denied(err);
  }
}

export async function manualCheckInAction(eventId: string, registrationId: string): Promise<ScanResult> {
  try {
    const { user } = await requirePermission("checkin");
    return { ok: true, ...(await checkInById(db, { eventId, registrationId, staffId: user.id })) };
  } catch (err) {
    return denied(err);
  }
}

export async function undoCheckInAction(eventId: string, registrationId: string): Promise<{ ok: boolean; message: string }> {
  try {
    const { user } = await requirePermission("checkin");
    const outcome = await undoCheckIn(db, { registrationId, staffId: user.id, eventId });
    const message = {
      undone: "Check-in undone.",
      not_found: "Registration not found.",
      not_checked_in: "That check-in was already undone.",
      has_certificate: "This person already has a certificate for this event. Revoke it first, then undo the check-in.",
    }[outcome];
    return { ok: outcome === "undone", message };
  } catch (err) {
    return denied(err);
  }
}

export async function searchCheckInAction(eventId: string, q: string) {
  try {
    await requirePermission("checkin");
    return { ok: true as const, results: await searchForCheckIn(db, eventId, q.slice(0, 100)) };
  } catch (err) {
    return denied(err);
  }
}

export async function adminCancelAction(eventId: string, registrationId: string): Promise<{ ok: boolean; message: string }> {
  try {
    const { user } = await requirePermission("registrations:manage");
    const res = await adminCancel(db, { registrationId, actorId: user.id, eventId });
    await updatePublicTags(eventTags.seats(eventId));
    kickOutbox();
    return { ok: true, message: res.promotedRegistrationId ? "Cancelled. The next person on the waitlist got the seat." : "Cancelled." };
  } catch (err) {
    if (err instanceof RegistrationError) return { ok: false, message: err.message };
    return denied(err);
  }
}
