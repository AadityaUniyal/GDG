/** Cached public reads for engagement data, tagged with the event's tag so admin edits refresh them. */
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@gdg/core/lib/db";
import { eventTags } from "@gdg/core/modules/events/cached";
import { listPublicResources } from "./resources";

export async function getEventResources(eventId: string, slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(eventTags.bySlug(slug));
  return listPublicResources(db, eventId);
}
