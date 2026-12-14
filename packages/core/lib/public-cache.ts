/**
 * The public site, GDG Pass and the Console are separate Next.js apps (separate Vercel projects), each with its
 * own cache. `updateTag()` in a Console or Pass server action only clears that app's cache, so the public pages
 * kept serving old data until their cacheLife ran out. `updatePublicTags()` clears the local cache and asks the
 * public site to drop the same tags through /api/revalidate.
 *
 * Auth: a token derived from BETTER_AUTH_SECRET, which every app already shares (sign-in works across all three).
 * Only the HMAC goes over the wire, never the secret.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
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
  if (!expected || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

/** Call from server actions instead of updateTag() for any tag a public page reads. Never throws. */
export async function updatePublicTags(...tags: string[]) {
  const wanted = [...new Set(tags)].filter(isPublicTag);
  for (const t of wanted) updateTag(t);
  const origin = process.env.BETTER_AUTH_URL;
  const token = revalidateToken();
  if (!origin || !token || wanted.length === 0) return;
  try {
    const res = await fetch(new URL("/api/revalidate", origin), {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ tags: wanted }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) console.error("public cache revalidation refused", res.status);
  } catch (err) {
    // The change is saved either way; the public page just catches up when its cache expires.
    console.error("public cache revalidation failed", err);
  }
}
