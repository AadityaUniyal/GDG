import { and, eq } from "drizzle-orm";
import { eventDays } from "@gdg/core/db/schema";
import type { DbOrTx } from "@gdg/core/lib/db/types";

/**
 * Day banners can point their button at a task or session ("task:<id>", "session:<id>"). When that task or session is
 * removed, the button goes too, so a banner never links to something that no longer exists.
 */
export async function clearBannerButtons(tx: DbOrTx, eventId: string, target: `task:${string}` | `session:${string}`) {
  await tx.update(eventDays).set({ ctaLabel: null, ctaTarget: null }).where(and(eq(eventDays.eventId, eventId), eq(eventDays.ctaTarget, target)));
}
