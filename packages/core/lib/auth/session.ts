import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./server";

/**
 * Current user, or null. Reads cookies, so call it inside a <Suspense> boundary.
 * Wrapped in React cache(): a layout, its nav, the page and its gates all ask for the user during one render, and
 * they now share one session lookup instead of one database read each. Server actions run outside a render, so
 * they still read fresh.
 */
export const getCurrentUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/** Use in server actions and member pages. Redirects anonymous visitors to /login. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
