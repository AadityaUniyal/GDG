"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUserRoles } from "@gdg/core/lib/auth/rbac";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getEvent } from "@gdg/core/modules/events";
import { getHubAccess } from "@gdg/core/modules/hub";
import { HUB_VIEW_COOKIE } from "@/lib/hub";

/** The cookie that keeps one team member in a hub's team view: the hub's own path only, for a working day. */
async function hubTeamCookie(slug: string, on: boolean) {
  const jar = await cookies();
  const path = `/e/${slug}`;
  if (on) jar.set(HUB_VIEW_COOKIE, "team", { path, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 });
  else jar.set(HUB_VIEW_COOKIE, "", { path, maxAge: 0 });
}

/**
 * Switch one hub between the participant view (everyone's default) and the team view. Only the event's real team
 * can turn the team view on; anyone can turn it off.
 */
export async function setHubTeamViewAction(slug: string, on: boolean) {
  const path = `/e/${slug}`;
  if (!on) {
    await hubTeamCookie(slug, false);
    redirect(path);
  }
  const user = await getCurrentUser();
  const event = user ? await getEvent(slug) : null;
  if (!user || !event) redirect(path);
  const access = await getHubAccess(db, event.id, user.id, await getUserRoles(user.id));
  if (access.kind === "staff") await hubTeamCookie(slug, true);
  redirect(path);
}
