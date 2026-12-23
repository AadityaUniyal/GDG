/**
 * pg 8.x treats sslmode=prefer, require and verify-ca as verify-full, and logs a SECURITY WARNING on every cold start
 * saying so (the next major version switches them to weaker libpq meanings). Writing verify-full out keeps exactly the
 * behaviour we already have, keeps it when pg 9 lands, and stops the warning filling the error log.
 *
 * Left alone: no sslmode (local PGlite), disable / allow, verify-full, and URLs that opted into libpq semantics
 * with uselibpqcompat=true.
 */
const ALIASED_TO_VERIFY_FULL = new Set(["prefer", "require", "verify-ca"]);

export function withExplicitSslMode(connectionString: string): string;
export function withExplicitSslMode(connectionString: string | undefined): string | undefined;
export function withExplicitSslMode(connectionString: string | undefined): string | undefined {
  if (!connectionString) return connectionString;
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    return connectionString;
  }
  const mode = url.searchParams.get("sslmode");
  if (!mode || !ALIASED_TO_VERIFY_FULL.has(mode)) return connectionString;
  if (url.searchParams.get("uselibpqcompat") === "true") return connectionString;
  url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}
