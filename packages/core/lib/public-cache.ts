/**
 * Clearing the cache for anything a public page reads.
 *
 * Since 2026-12-23 the site, GDG Pass and the Console are one Next.js app with one cache, so `updateTag()` in a
 * server action is enough: `updatePublicTags()` no longer also calls /api/revalidate over HTTP (that cost every
 * admin save an extra function call, up to 4 s). The endpoint and its token stay only for the old separate member
 * and admin projects, which are kept as the rollback path and still post to it.
 *
 * Auth for that endpoint: a token derived from BETTER_AUTH_SECRET. Only the HMAC goes over the wire, never the secret.
 */
import { createHmac } from "node:crypto";
import { safeEqual } from "@gdg/core/lib/safe-equal";
import { updateTag } from "next/cache";

/** Only tags the public site actually caches with. Anything else is refused by the endpoint. */
const PUBLIC_TAG = /^(events|stats|showcase|openings|team|team:\d{4}-\d{2}|event:[a-z0-9-]{1,100}|event-seats:[0-9a-f-]{36}|profile:[a-z0-9-]{2,39})$/;

export const isPublicTag = (t: unknown): t is string => typeof t === "string" && PUBLIC_TAG.test(t);

export function revalidateToken(secret = process.env.BETTER_AUTH_SECRET ?? ""): string | null {
  if (secret.length < 32) return null;
  return createHmac("sha256", secret).update("gdg:revalidate-public:v1").digest("hex");
}

export function checkRevalidateToken(given: string): boolean {
  const expected = revalidateToken();
  if (!expected) return false;
  return safeEqual(given, expected);
}

/** Call from server actions instead of updateTag() for any tag a public page reads. Never throws. */
export async function updatePublicTags(...tags: string[]) {
  for (const t of new Set(tags)) if (isPublicTag(t)) updateTag(t);
}
