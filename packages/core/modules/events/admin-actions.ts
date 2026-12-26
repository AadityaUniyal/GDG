"use server";

import { redirect } from "next/navigation";
import { updatePublicTags } from "@gdg/core/lib/public-cache";
import { ForbiddenError, requirePermission } from "@gdg/core/lib/auth/rbac";
import { db } from "@gdg/core/lib/db";
import { fromZonedInput } from "@gdg/core/lib/time";
import { resolveFeatures } from "@gdg/core/db/schema";
import { createEvent, EventAdminError, transitionEvent, updateEvent, updateRegistrationForm, type EventTransition } from "./admin-commands";
import { eventInputSchema } from "./admin-schema";
import { kickOutbox } from "@gdg/core/modules/notifications";
import { eventTags } from "./cached";
import { rethrowNextError } from "@gdg/core/lib/action-state";

export type AdminActionState =
  | { ok: true; message: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string>; details?: string[] }
  | null;

const TZ = "Asia/Kolkata";

function parseEventForm(fd: FormData) {
  const str = (k: string) => String(fd.get(k) ?? "");
  const capacity = str("capacity").trim();
  return eventInputSchema.safeParse({
    title: str("title"),
    slug: str("slug"),
    summary: str("summary"),
    bodyMd: str("bodyMd"),
    kind: str("kind"),
    startsAt: fromZonedInput(str("startsAt"), TZ) ?? undefined,
    endsAt: fromZonedInput(str("endsAt"), TZ) ?? undefined,
    venue: str("venue"),
    isOnline: fd.get("isOnline") === "on",
    meetingUrl: str("meetingUrl"),
    externalUrl: str("externalUrl"),
    interestFormUrl: str("interestFormUrl"),
    communityUrl: str("communityUrl"),
    capacity: capacity === "" ? null : Number(capacity),
    waitlistEnabled: fd.get("waitlistEnabled") === "on",
    registrationOpensAt: fromZonedInput(str("registrationOpensAt"), TZ),
    registrationClosesAt: fromZonedInput(str("registrationClosesAt"), TZ),
    level: str("level") === "" ? null : str("level"),
    topics: str("topics"),
    prepMd: str("prepMd"),
    theme: {
      colour: str("themeColour"),
      banner: str("themeBanner"),
      emoji: str("themeEmoji"),
      bannerImageUrl: str("themeBannerImageUrl"),
      skin: str("themeSkin") || "gdg",
    },
    features: {
      challenges: fd.get("featChallenges") === "on",
      leaderboard: fd.get("featLeaderboard") === "on",
      leaderboardVisibility: str("featLeaderboardVisibility"),
      leaderboardFrozen: fd.get("featLeaderboardFrozen") === "on",
      announcements: fd.get("featAnnouncements") === "on",
      agenda: fd.get("featAgenda") === "on",
      resources: fd.get("featResources") === "on",
      hub: fd.get("featHub") === "on",
      projects: fd.get("featProjects") === "on",
      attendancePoints: str("featAttendancePoints").trim() === "" ? 0 : Number(str("featAttendancePoints")),
      leaderboardFrozenAt: null,
    },
  });
}

function refreshPublic(eventId: string, ...slugs: (string | null | undefined)[]) {
  return updatePublicTags(eventTags.list, eventTags.seats(eventId), "stats", ...slugs.filter((s): s is string => Boolean(s)).map(eventTags.bySlug));
}

function fail(err: unknown): AdminActionState {
  rethrowNextError(err);
  if (err instanceof ForbiddenError) return { ok: false, message: "You don't have permission to do that." };
  if (err instanceof EventAdminError) return { ok: false, message: err.message, details: err.details };
  console.error("admin event action failed", err);
  return { ok: false, message: "Something went wrong. Please try again." };
}

/** The hub settings the form was opened with (a hidden field), for updateEvent's merge. Missing or bad: no merge. */
function featuresBase(fd: FormData) {
  const raw = fd.get("featuresBase");
  if (typeof raw !== "string" || !raw) return undefined;
  try {
    return resolveFeatures(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0] ?? "form")] ??= i.message;
  return out;
}

export async function createEventAction(_prev: AdminActionState, fd: FormData): Promise<AdminActionState> {
  let id: string;
  try {
    const { user } = await requirePermission("events:manage");
    const parsed = parseEventForm(fd);
    if (!parsed.success) return { ok: false, message: "Some fields need fixing", fieldErrors: fieldErrors(parsed.error.issues) };
    id = (await createEvent(db, user.id, parsed.data)).id;
  } catch (err) {
    return fail(err);
  }
  redirect(`/admin/events/${id}?created=1`);
}

export async function updateEventAction(eventId: string, _prev: AdminActionState, fd: FormData): Promise<AdminActionState> {
  try {
    const { user } = await requirePermission("events:manage");
    const parsed = parseEventForm(fd);
    if (!parsed.success) return { ok: false, message: "Some fields need fixing", fieldErrors: fieldErrors(parsed.error.issues) };
    const res = await updateEvent(db, user.id, eventId, parsed.data, { featuresBase: featuresBase(fd) });
    await refreshPublic(eventId, res.slug, res.previousSlug);
    if (res.promoted.length) kickOutbox();
    const extra = res.promoted.length ? ` ${res.promoted.length} people moved off the waitlist.` : "";
    return { ok: true, message: `Saved.${extra}` };
  } catch (err) {
    return fail(err);
  }
}

export async function saveFormAction(eventId: string, questionsJson: string): Promise<AdminActionState> {
  try {
    const { user } = await requirePermission("events:manage");
    let questions: unknown;
    try {
      questions = JSON.parse(questionsJson);
    } catch {
      return { ok: false, message: "Couldn't read the form" };
    }
    await updateRegistrationForm(db, user.id, eventId, questions);
    await updatePublicTags(eventTags.list);
    return { ok: true, message: "Form saved." };
  } catch (err) {
    return fail(err);
  }
}

export async function transitionEventAction(eventId: string, transition: EventTransition): Promise<AdminActionState> {
  try {
    const { user } = await requirePermission("events:manage");
    const res = await transitionEvent(db, user.id, eventId, transition);
    await refreshPublic(eventId, res.slug);
    if (res.notified) kickOutbox();
    const note = res.notified ? ` ${res.notified} registrants will be emailed.` : "";
    return { ok: true, message: `Event is now ${res.status.replaceAll("_", " ")}.${note}` };
  } catch (err) {
    return fail(err);
  }
}
