"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUserRoles } from "@gdg/core/lib/auth/rbac";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getEvent } from "@gdg/core/modules/events";
import { getHubAccess } from "@gdg/core/modules/hub";
import { HUB_PREVIEW_COOKIE, type HubPreview } from "@/lib/hub";

/**
 * Switch the team's "view as" preview for one hub on or off. Only the event's team may set it; the cookie lives on
 * the hub's own path and expires after a working day.
 */
export async function setHubPreviewAction(slug: string, mode: HubPreview | null) {
  const user = await getCurrentUser();
  const event = user ? await getEvent(slug) : null;
  if (!user || !event) redirect(`/e/${slug}`);
  const access = await getHubAccess(db, event.id, user.id, await getUserRoles(user.id));
  const jar = await cookies();
  const path = `/e/${slug}`;
  if (access.kind === "staff" && mode) {
    jar.set(HUB_PREVIEW_COOKIE, mode, { path, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 });
  } else {
    jar.set(HUB_PREVIEW_COOKIE, "", { path, maxAge: 0 });
  }
  redirect(path);
}
