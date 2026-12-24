import "server-only";
import type { ProjectCommunity, ProjectGithub, ProjectIssue } from "@gdg/core/db/schema";

/**
 * Reads a public repository from GitHub's REST API: the repo itself, its community profile (which contributor files
 * exist) and the open issues carrying the project's beginner label.
 *
 * Without a token GitHub allows 60 requests an hour per server IP; with `GITHUB_TOKEN` (a fine-grained token with no
 * extra permissions is enough for public repos) it allows 5,000. Each refresh costs 3 requests, and results are cached
 * on the project row, so even the anonymous limit covers about 20 repos every 6 hours.
 */
const API = "https://api.github.com";
const TIMEOUT_MS = 8_000;

export class GithubError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "GithubError";
  }
}

async function gh<T>(path: string): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "gdg-event-hub",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { headers, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (!res.ok) {
    if (res.status === 404) throw new GithubError("GitHub can't find this repository (renamed, deleted or private?)", 404);
    if (res.status === 403 || res.status === 429) {
      const reset = Number(res.headers.get("x-ratelimit-reset"));
      const when = reset ? ` Try again after ${new Date(reset * 1000).toISOString().slice(11, 16)} UTC.` : "";
      throw new GithubError(`GitHub's rate limit was reached.${when}`, res.status);
    }
    throw new GithubError(`GitHub answered ${res.status}`, res.status);
  }
  return (await res.json()) as T;
}

type RepoJson = {
  full_name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  pushed_at: string | null;
  archived: boolean;
  default_branch: string;
  homepage: string | null;
  topics?: string[];
  license: { name: string } | null;
  fork: boolean;
};

type CommunityJson = {
  health_percentage: number | null;
  files: Record<string, { html_url?: string } | null>;
};

type IssueJson = {
  number: number;
  title: string;
  html_url: string;
  assignee: unknown | null;
  assignees?: unknown[];
  comments: number;
  labels: ({ name?: string } | string)[];
  updated_at: string;
  pull_request?: unknown;
};

/** Everything the hub shows for one repo. `label` is the issue label to count, e.g. "good first issue". */
export async function fetchGithubProject(repo: string, label: string): Promise<ProjectGithub> {
  const [owner, name] = repo.split("/");
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const info = await gh<RepoJson>(base);
  const [community, issues] = await Promise.all([
    // The community profile isn't available for forks; treat that (or any failure) as unknown, not as an error.
    info.fork ? Promise.resolve(null) : gh<CommunityJson>(`${base}/community/profile`).catch(() => null),
    gh<IssueJson[]>(`${base}/issues?state=open&labels=${encodeURIComponent(label)}&sort=updated&per_page=30`).catch(() => [] as IssueJson[]),
  ]);

  // The issues endpoint also returns pull requests; they carry a `pull_request` key.
  const list: ProjectIssue[] = issues
    .filter((i) => !i.pull_request)
    .map((i) => ({
      number: i.number,
      title: i.title.slice(0, 200),
      url: i.html_url,
      assigned: Boolean(i.assignee) || (i.assignees?.length ?? 0) > 0,
      comments: i.comments,
      labels: i.labels.map((l) => (typeof l === "string" ? l : (l.name ?? ""))).filter(Boolean).slice(0, 6),
      updatedAt: i.updated_at,
    }));

  const has = (k: string) => Boolean(community?.files?.[k]);
  const communityOut: ProjectCommunity | null = community
    ? {
        health: community.health_percentage,
        readme: has("readme"),
        contributing: has("contributing"),
        license: has("license"),
        codeOfConduct: has("code_of_conduct") || has("code_of_conduct_file"),
        issueTemplate: has("issue_template"),
        prTemplate: has("pull_request_template"),
        contributingUrl: community.files?.contributing?.html_url ?? null,
      }
    : null;

  return {
    fullName: info.full_name,
    description: info.description?.slice(0, 300) ?? null,
    language: info.language,
    stars: info.stargazers_count,
    forks: info.forks_count,
    openIssues: info.open_issues_count,
    goodFirstIssues: list.length,
    pushedAt: info.pushed_at,
    archived: info.archived,
    defaultBranch: info.default_branch,
    homepage: info.homepage || null,
    topics: (info.topics ?? []).slice(0, 8),
    licenseName: info.license?.name ?? null,
    issues: list,
    community: communityOut,
    error: null,
  };
}
