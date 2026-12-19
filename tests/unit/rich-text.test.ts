import { describe, expect, it } from "vitest";
import { linkKind } from "@gdg/ui/buddy/rich-text";

describe("Byte reply links", () => {
  it("links real public pages with the client router", () => {
    for (const href of ["/", "/events", "/events/intro-to-flutter", "/team", "/about", "/code-of-conduct", "/start", "/showcase", "/events?kind=workshop"]) {
      expect(linkKind(href), href).toBe("site");
    }
  });

  it("sends GDG Pass and Console links through a full page load", () => {
    for (const href of ["/app", "/app/tickets", "/app/certificates", "/admin/events"]) expect(linkKind(href), href).toBe("other-app");
  });

  it("opens only the chapter's Instagram in a new tab", () => {
    expect(linkKind("https://www.instagram.com/gdg.geu/")).toBe("external");
    expect(linkKind("https://instagram.com/someone-else")).toBeNull();
  });

  it("drops invented or unsafe paths", () => {
    for (const href of ["/how-it-works", "/events/a/b", "//evil.example", "https://evil.example", "javascript:alert(1)", "/apple"]) {
      expect(linkKind(href), href).toBeNull();
    }
  });
});
