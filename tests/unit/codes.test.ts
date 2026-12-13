import { describe, expect, it } from "vitest";
import { CODE_ALPHABET, newInviteCode, newTicketCode, newVerifyCode } from "@gdg/core/lib/codes";

describe("codes", () => {
  it("ticket codes are 26 Crockford base32 chars and unique", () => {
    const codes = new Set(Array.from({ length: 5000 }, newTicketCode));
    expect(codes.size).toBe(5000);
    for (const c of codes) {
      expect(c).toHaveLength(26);
      expect([...c].every((ch) => CODE_ALPHABET.includes(ch))).toBe(true);
    }
  });
  it("verify codes have the GDG-GEU-XXXX-XXXX shape without ambiguous letters", () => {
    for (let i = 0; i < 500; i++) {
      expect(newVerifyCode()).toMatch(/^GDG-GEU-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    }
  });
  it("invite codes are 8 chars", () => {
    expect(newInviteCode()).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
  });
});
