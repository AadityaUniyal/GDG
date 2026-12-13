import "server-only";
import { cache } from "react";
import { can } from "@gdg/core/lib/auth/permissions";
import { getUserRoles } from "@gdg/core/lib/auth/rbac";
import { requireUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getProfile } from "@gdg/core/modules/members";
import { computeStreak, computeXp, getHistory, levelFor } from "@gdg/core/modules/progress";

/**
 * The signed-in member, their roles and profile, deduplicated per request with React `cache`
 * so the shell and the page can both ask without extra queries. Reads cookies: call inside <Suspense>.
 */
export const getMember = cache(async () => {
  const user = await requireUser();
  const [roles, profile] = await Promise.all([getUserRoles(user.id), getProfile(db, user.id)]);
  return { user, roles, profile, isStaff: can(roles, "admin:access") };
});

/** Attendance history plus the derived level and streak. */
export const getProgress = cache(async (userId: string) => {
  const now = new Date();
  const history = await getHistory(db, userId, now);
  return { now, history, level: levelFor(computeXp(history)), streak: computeStreak(history.attended, now) };
});

export const firstName = (name: string) => name.split(" ")[0] || name;
