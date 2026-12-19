import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Renders the tiny markdown subset the bot uses (**bold**, *italic*, [links](/path), "- " bullets)
 * as React elements. No HTML is ever injected, and only on-site paths and the chapter's
 * Instagram become links, so a model mistake can't send people somewhere unexpected.
 */
const TOKEN = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
const SAFE_EXTERNAL = /^https:\/\/(www\.)?instagram\.com\/gdg\.geu\/?$/;
// Pages that exist on the public site. The model sometimes invents paths (/how-it-works), so anything
// else renders as plain text rather than a link to a 404.
const SITE_PAGE = /^\/(?:events(?:\/[a-z0-9-]+)?|team|about|code-of-conduct|privacy|start|showcase|verify|login)?\/?(?:[?#][\w=&#-]*)?$/;
// GDG Pass and the Console are separate apps behind rewrites: the client router can't navigate into
// them, so they get a plain <a> (a full page load).
const OTHER_APP = /^\/(?:app|admin)(?:\/[a-z0-9-]+)*\/?$/;

/** How a link in a bot reply is rendered: client-side, full page load, new tab, or not at all. */
export function linkKind(href: string): "site" | "other-app" | "external" | null {
  if (SITE_PAGE.test(href)) return "site";
  if (OTHER_APP.test(href)) return "other-app";
  if (SAFE_EXTERNAL.test(href)) return "external";
  return null;
}

function inline(text: string, key: string): ReactNode[] {
  return text.split(TOKEN).map((part, i) => {
    const k = `${key}-${i}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={k}>{inline(part.slice(2, -2), k)}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const [, label, href] = link;
      const cls = "font-medium text-g-blue-text underline decoration-2 underline-offset-2 hover:decoration-g-blue";
      const kind = linkKind(href);
      if (kind === "site") return <Link key={k} href={href} className={cls}>{label}</Link>;
      if (kind === "other-app") return <a key={k} href={href} className={cls}>{label}</a>;
      if (kind === "external") return <a key={k} href={href} target="_blank" rel="noopener noreferrer" className={cls}>{label}</a>;
      return <span key={k}>{label}</span>;
    }
    if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) {
      if (part.length > 2) return <em key={k}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = (key: string) => {
    if (!bullets.length) return;
    blocks.push(
      <ul key={key} className="my-1.5 space-y-1 pl-4 [&>li]:list-disc">
        {bullets.map((b, i) => <li key={i}>{inline(b, `${key}-${i}`)}</li>)}
      </ul>,
    );
    bullets = [];
  };
  text.split("\n").forEach((line, i) => {
    const bullet = /^\s*[-•*]\s+(.*)$/.exec(line);
    if (bullet) return void bullets.push(bullet[1]);
    flush(`ul-${i}`);
    if (line.trim()) blocks.push(<p key={i} className="my-1 first:mt-0 last:mb-0">{inline(line, `p-${i}`)}</p>);
  });
  flush("ul-end");
  return <>{blocks}</>;
}
