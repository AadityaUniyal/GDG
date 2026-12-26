import type { ForkyFacts } from "./facts";

/**
 * Forky without AI (turned off, daily cap reached, or Google's free tier said "slow down"): short answers built from
 * the same facts, so the chat always says something true.
 */
export function forkyScripted(question: string, f: ForkyFacts): string {
  const q = question.toLowerCase();
  const nextSession = f.sessions.find((s) => s.state === "live") ?? f.sessions.find((s) => s.state === "joinable" || s.state === "upcoming");
  const openTasks = f.tasks.filter((t) => t.open);

  if (/session|live|join|meet|call|class|today/.test(q)) {
    if (!nextSession) return `No sessions coming up right now. The full list is on [Journey](${f.base}/sessions).`;
    const lead = nextSession.state === "live" ? "Live right now" : "Next up";
    return `${lead}: **${nextSession.title}**, ${nextSession.when}. Join from [the sessions page](${f.base}/sessions); the button opens 15 minutes before.`;
  }
  if (/task|assignment|due|deadline|submit/.test(q)) {
    if (!openTasks.length) return `No tasks are open right now. New ones show up on [Tasks](${f.base}/tasks) when they open.`;
    const list = openTasks
      .slice(0, 3)
      .map((t) => `- [${t.title}](${f.base}/tasks/${t.id}) · ${t.points} pts${t.due ? ` · due ${t.due}` : ""}`)
      .join("\n");
    return `Open tasks:\n${list}`;
  }
  if (/project|repo|issue|contribut/.test(q)) {
    if (!f.projects.length) return "The organisers haven't listed projects yet. Check back soon!";
    const list = f.projects
      .slice(0, 3)
      .map((p) => `- [${p.repo}](${f.base}/projects/${p.id})${p.difficulty ? ` · ${p.difficulty}` : ""}`)
      .join("\n");
    return `Projects to contribute to:\n${list}\n\nEach one has a **Start here** tab with the steps.`;
  }
  if (/point|rank|leaderboard|score/.test(q)) {
    return `Points come from accepted tasks, sessions attended and points the organisers give. See where you stand on [the leaderboard](${f.base}/leaderboard).`;
  }
  if (/clone|branch|commit|push|pull|merge|rebase|fork|git/.test(q)) {
    return "Quick path to a first pull request:\n- Fork the repo on GitHub\n- `git clone` your fork\n- `git checkout -b my-fix`\n- Make the change, then `git commit -m \"Fix: …\"`\n- `git push origin my-fix` and open a pull request\n\nStuck? Ask a mentor in the next session.";
  }
  return `I'm in quiet mode right now, so I can only point the way: [sessions](${f.base}/sessions), [tasks](${f.base}/tasks), [projects](${f.base}/projects) or [the leaderboard](${f.base}/leaderboard).`;
}
