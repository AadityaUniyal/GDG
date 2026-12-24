import type { ParticipantTask } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";

export type TaskBucket = "todo" | "changes" | "review" | "done" | "closed";

/** Where a task stands for one participant. */
export function taskBucket(t: ParticipantTask, now: Date): TaskBucket {
  const s = t.submission?.status;
  if (s === "accepted") return "done";
  if (s === "pending") return "review";
  const closed = (t.dueAt && t.dueAt <= now) || (t.submission && t.submission.attempts >= t.maxAttempts);
  if (closed) return "closed";
  if (s === "changes_requested" || s === "rejected") return "changes";
  return "todo";
}

const LOOK: Record<TaskBucket, { text: string; cls: string }> = {
  todo: { text: "To do", cls: "bg-white" },
  changes: { text: "Needs changes", cls: "bg-g-blue-pastel" },
  review: { text: "Waiting for review", cls: "bg-g-yellow-pastel" },
  done: { text: "Accepted", cls: "bg-g-green text-white" },
  closed: { text: "Closed", cls: "bg-off-white text-ink-muted" },
};

export function TaskBadge({ bucket }: { bucket: TaskBucket }) {
  const l = LOOK[bucket];
  return <span className={cn("rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-xs font-bold uppercase", l.cls)}>{l.text}</span>;
}

export const KIND_LABEL: Record<string, string> = { report: "Assignment", contribution: "Contribution", quest: "Quick quest", showcase: "Showcase" };
