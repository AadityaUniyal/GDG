import "server-only";
/**
 * Hub settings an event organiser can change from the hub itself: the hub switch, its look, which parts are on, and
 * the leaderboard's visibility and freeze. They live in events.features / events.theme (jsonb), so this merges the
 * changed keys into what is stored and keeps the freeze time server-stamped.
 */
import { eq } from "drizzle-orm";
import { z } from "zod";
import { EVENT_SKINS, events, LEADERBOARD_VISIBILITY, resolveFeatures, resolveTheme } from "@gdg/core/db/schema";
import { audit } from "@gdg/core/lib/audit";
import type { Db } from "@gdg/core/lib/db/types";
import { UserFacingError } from "@gdg/core/lib/errors";

export const hubPartsSchema = z.object({
  hub: z.boolean(),
  skin: z.enum(EVENT_SKINS, { message: "Pick a hub look" }),
  projects: z.boolean(),
  challenges: z.boolean(),
  leaderboard: z.boolean(),
  announcements: z.boolean(),
  attendancePoints: z.number({ message: "Attendance points must be a number" }).int("Use a whole number").min(0).max(100, "At most 100 points a session"),
});

export const leaderboardSettingsSchema = z.object({
  leaderboardVisibility: z.enum(LEADERBOARD_VISIBILITY),
  leaderboardFrozen: z.boolean(),
});

type Patch = Partial<z.output<typeof hubPartsSchema>> & Partial<z.output<typeof leaderboardSettingsSchema>>;

/** Applies a partial change and returns the event's slug (for cache refresh). */
export async function updateHubSettings(db: Db, actorId: string, eventId: string, patch: Patch) {
  return db.transaction(async (tx) => {
    const [row] = await tx.select({ slug: events.slug, features: events.features, theme: events.theme }).from(events).where(eq(events.id, eventId)).for("update").limit(1);
    if (!row) throw new UserFacingError("That event no longer exists.");
    const before = resolveFeatures(row.features);
    const { skin, ...featurePatch } = patch;
    const next = { ...before, ...featurePatch };
    // Freeze time: kept while it stays frozen, stamped now on a new freeze, cleared on unfreeze.
    next.leaderboardFrozenAt = next.leaderboardFrozen ? (before.leaderboardFrozen ? before.leaderboardFrozenAt : null) ?? new Date().toISOString() : null;
    const theme = skin ? { ...resolveTheme(row.theme), skin } : undefined;
    await tx
      .update(events)
      .set({ features: next, ...(theme ? { theme } : {}), updatedAt: new Date() })
      .where(eq(events.id, eventId));
    await audit(tx, { actorId, action: "hub.settings.update", entity: "event", entityId: eventId, before, after: { ...next, ...(skin ? { skin } : {}) } });
    return row.slug;
  });
}
