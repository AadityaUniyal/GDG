/**
 * Pure parsing for what admins paste: GitHub repository links and Google Meet links. No database or network,
 * so the rules are unit-tested directly.
 */

/** GitHub's own limits: owner up to 39 characters (letters, digits, hyphens), repo up to 100 (also . and _). */
const OWNER = /^[a-z0-9](?:[a-z0-9-]{0,38})$/;
const REPO = /^[a-z0-9._-]{1,100}$/;

/**
 * "owner/name" in lower case from anything a person might paste: a repo URL, an issue or pull-request URL, a
 * clone URL (https or ssh) or plain owner/name. Null when it isn't a GitHub repository.
 */
export function normaliseRepo(input: string): string | null {
  let s = input.trim();
  if (!s) return null;
  s = s.replace(/^git@github\.com:/i, "github.com/");
  s = s.replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "");
  // Anything that still looks like a URL is another site.
  if (/^[a-z]+:\/\//i.test(s) || s.includes(" ")) return null;
  const [owner, rawName] = s.split(/[/?#]/).filter(Boolean);
  if (!owner || !rawName) return null;
  const name = rawName.replace(/\.git$/i, "").toLowerCase();
  const o = owner.toLowerCase();
  if (!OWNER.test(o) || !REPO.test(name) || name === "." || name === "..") return null;
  return `${o}/${name}`;
}

export type RepoPaste = { repos: string[]; invalid: string[]; duplicates: number };

/** Splits a bulk paste (new lines, commas or spaces) into unique repositories, keeping the order pasted. */
export function parseRepoPaste(text: string, max = 50): RepoPaste {
  const parts = text.split(/[\s,]+/).map((p) => p.trim()).filter(Boolean);
  const repos: string[] = [];
  const invalid: string[] = [];
  let duplicates = 0;
  for (const p of parts) {
    const repo = normaliseRepo(p);
    if (!repo) invalid.push(p.slice(0, 80));
    else if (repos.includes(repo)) duplicates++;
    else if (repos.length < max) repos.push(repo);
  }
  return { repos, invalid, duplicates };
}

/** Meet codes look like abc-defg-hij; we also accept the older or custom forms Meet still opens. */
const MEET_CODE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * A canonical https://meet.google.com/<code> link from a pasted URL or a bare code, or null if it isn't one.
 * Query strings (such as ?authuser=1 or ?pli=1) are dropped: they belong to one person's browser.
 */
export function normaliseMeet(input: string): string | null {
  const s = input.trim().toLowerCase();
  if (!s) return null;
  const code = s
    .replace(/^(?:https?:\/\/)?meet\.google\.com\//, "")
    .split(/[?#]/)[0]
    .replace(/\/+$/, "");
  if (code.includes("/") || code.includes(".") || code.length < 3 || code.length > 60) return null;
  if (!MEET_CODE.test(code)) return null;
  return `https://meet.google.com/${code}`;
}

/** The parts of a GitHub pull-request link, or null. Used to check "link to your pull request" tasks. */
export function parsePullRequestUrl(url: string): { repo: string; number: number } | null {
  const m = url.trim().match(/^https:\/\/(?:www\.)?github\.com\/([^/\s]+)\/([^/\s]+)\/pull\/(\d+)(?:[/?#].*)?$/i);
  if (!m) return null;
  const repo = normaliseRepo(`${m[1]}/${m[2]}`);
  return repo ? { repo, number: Number(m[3]) } : null;
}
