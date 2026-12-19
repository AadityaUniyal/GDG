import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { siteUrl } from "@gdg/core/lib/site";
import { eventTags, getPastEvents, getUpcomingEvents } from "@gdg/core/modules/events";

/** Generated from the database and cached; event edits revalidate the "events" tag. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  cacheTag(eventTags.list);
  const [upcoming, past] = await Promise.all([getUpcomingEvents(200), getPastEvents(200)]);
  const pages = ["", "/events", "/showcase", "/start", "/team", "/about", "/code-of-conduct", "/privacy"].map((p) => ({
    url: `${siteUrl}${p}`,
    changeFrequency: "weekly" as const,
    priority: p === "" ? 1 : 0.7,
  }));
  const events = [...upcoming, ...past].map((e) => ({
    url: `${siteUrl}/events/${e.slug}`,
    // No lastModified: events have no edited-at time, and the start date (often in the future) isn't one.
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));
  return [...pages, ...events];
}
