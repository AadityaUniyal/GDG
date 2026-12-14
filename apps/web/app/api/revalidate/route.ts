import { revalidateTag } from "next/cache";
import { checkRevalidateToken, isPublicTag } from "@gdg/core/lib/public-cache";

/**
 * Called by the Console and GDG Pass after they change something the public site caches (see lib/public-cache).
 * Expires the given tags immediately, so the next visitor gets fresh data.
 */
export async function POST(request: Request) {
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!checkRevalidateToken(given)) return new Response("Unauthorized", { status: 401 });

  let tags: unknown;
  try {
    tags = ((await request.json()) as { tags?: unknown }).tags;
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > 20 || !tags.every(isPublicTag)) {
    return new Response("Bad request", { status: 400 });
  }
  for (const t of tags) revalidateTag(t, { expire: 0 });
  return Response.json({ revalidated: tags.length }, { headers: { "Cache-Control": "no-store" } });
}
