/** Cached public reads. Edits call updatePublicTags("showcase", `profile:${handle}`) so the public site's cache is cleared too. */
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@gdg/core/lib/db";
import { getPublicProfile, listShowcase } from "./projects";

export async function getShowcase(limit = 60) {
  "use cache";
  cacheLife("hours");
  cacheTag("showcase");
  return listShowcase(db, limit);
}

export async function getProfilePage(handle: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("showcase", `profile:${handle}`);
  return getPublicProfile(db, handle);
}
