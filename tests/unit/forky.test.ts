import { describe, expect, it } from "vitest";
import { redactPersonal, toForkyFacts } from "@gdg/core/modules/forky/facts";
import { toGeminiContents } from "@gdg/core/modules/forky/messages";
import { forkyPrompt } from "@gdg/core/modules/forky/prompt";
import { forkyScripted } from "@gdg/core/modules/forky/scripted";

const now = new Date("2027-01-04T08:30:00Z"); // 2 pm IST
const facts = toForkyFacts({
  slug: "zero2pr",
  title: "ZERO2PR",
  startsAt: new Date("2027-01-03T03:30:00Z"),
  endsAt: new Date("2027-01-10T15:30:00Z"),
  now,
  day: { day: 2, of: 8 },
  banner: { stage: "Explore", headline: "Pick a project" },
  sessions: [{ title: "Git basics", startsAt: new Date("2027-01-04T14:30:00Z"), endsAt: new Date("2027-01-04T16:00:00Z"), state: "upcoming" }],
  tasks: [
    { id: "t1", title: "Investigate a project", kind: "report", points: 10, dueAt: new Date("2027-01-05T18:29:00Z") },
    { id: "t0", title: "Old task", kind: "report", points: 5, dueAt: new Date("2027-01-03T18:29:00Z") },
  ],
  projects: [{ id: "p1", repo: "octocat/hello-world", difficulty: "beginner", github: { language: "Python", description: "A test repo" } }],
});

describe("Forky facts", () => {
  it("formats times in IST and marks closed tasks", () => {
    expect(facts.sessions[0].when).toContain("8:00");
    expect(facts.tasks.find((t) => t.id === "t1")?.open).toBe(true);
    expect(facts.tasks.find((t) => t.id === "t0")?.open).toBe(false);
    expect(facts.base).toBe("/e/zero2pr");
  });

  it("removes emails and phone numbers from questions, keeps links and code", () => {
    const out = redactPersonal("mail me at riya.k@geu.ac.in or +91 98765 43210, PR https://github.com/a/b/pull/12 and git log -n 5");
    expect(out).not.toContain("riya.k@geu.ac.in");
    expect(out).not.toContain("98765");
    expect(out).toContain("https://github.com/a/b/pull/12");
    expect(out).toContain("git log -n 5");
  });
});

describe("Forky prompt", () => {
  it("carries only event facts and links into the hub", () => {
    const p = forkyPrompt(facts);
    expect(p).toContain("[Investigate a project](/e/zero2pr/tasks/t1)");
    expect(p).toContain("[octocat/hello-world](/e/zero2pr/projects/p1)");
    expect(p).toContain("Git basics");
    expect(p).toMatch(/Don't do a participant's task for them/);
  });
});

describe("Forky scripted answers", () => {
  it("answers sessions, tasks, projects and git from facts", () => {
    expect(forkyScripted("when is the next session?", facts)).toContain("Git basics");
    const tasks = forkyScripted("what's due?", facts);
    expect(tasks).toContain("Investigate a project");
    expect(tasks).not.toContain("Old task");
    expect(forkyScripted("which repo should I pick", facts)).toContain("octocat/hello-world");
    expect(forkyScripted("how do I rebase", facts)).toContain("git checkout -b");
    expect(forkyScripted("tell me a joke", facts)).toContain("/e/zero2pr/sessions");
  });
});

describe("toGeminiContents", () => {
  it("starts with the user, merges repeats and renames assistant to model", () => {
    expect(
      toGeminiContents([
        { role: "assistant", content: "Hi!" },
        { role: "user", content: "a" },
        { role: "user", content: "b" },
        { role: "assistant", content: "c" },
      ]),
    ).toEqual([
      { role: "user", parts: [{ text: "a" }, { text: "b" }] },
      { role: "model", parts: [{ text: "c" }] },
    ]);
  });
});
