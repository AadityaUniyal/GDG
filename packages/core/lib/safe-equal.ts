import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Constant-time string comparison for secrets. Compares SHA-256 digests, so the inputs never need
 * equal byte lengths: comparing raw buffers threw a RangeError (a 500, not a 401) when a header had
 * the secret's character count but multibyte characters.
 */
export function safeEqual(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
