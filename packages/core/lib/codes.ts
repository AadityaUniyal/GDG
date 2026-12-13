import { randomBytes } from "node:crypto";

/** Crockford base32: no I, L, O, U, so codes survive being read aloud or typed. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Encodes random bytes as Crockford base32 (5 bits per character). */
function base32(bytes: Uint8Array, length: number): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5 && out.length < length) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out;
}

/** 130 bits of randomness (26 chars): unguessable, so tickets need no signature (DESIGN.md §8.3). */
export function newTicketCode(): string {
  return base32(randomBytes(17), 26);
}

/** e.g. GDG-GEU-7K3M-Q9XA: 40 random bits, short enough to type into the verify page. */
export function newVerifyCode(): string {
  const raw = base32(randomBytes(5), 8);
  return `GDG-GEU-${raw.slice(0, 4)}-${raw.slice(4)}`;
}

/** 8-char invite code for hackathon teams. */
export function newInviteCode(): string {
  return base32(randomBytes(5), 8);
}

export const CODE_ALPHABET = ALPHABET;
