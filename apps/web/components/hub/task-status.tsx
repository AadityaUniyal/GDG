import type { ParticipantTask } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { HubIcon } from "./icons";

export type TaskBucket = "todo" | "changes" | "rejected" | "review" | "done" | "closed";

/** Where a task stands for one participant. A rejected task with tries left can still be sent again. */
export function taskBucket(t: ParticipantTask, now: Date): TaskBucket {
  const s = t.submission?.status;
  if (s === "accepted") return "done";
  if (s === "pending") return "review";
  const closed = (t.dueAt && t.dueAt <= now) || (t.submission && t.submission.attempts >= t.maxAttempts);
  if (closed) return "closed";
  if (s === "changes_requested") return "changes";
  if (s === "rejected") return "rejected";
  return "todo";
}

/** The five task states from the board (05 · Task states), plus Closed for a missed deadline. */
const LOOK: Record<TaskBucket, { text: string; hint: string; cls: string; tab: string; ink: string; icon: "clock" | "alert" | "check" | "play" }> = {
  todo: { text: "Open", hint: "Not started", cls: "bg-white", tab: "bg-white", ink: "", icon: "play" },
  review: { text: "In review", hint: "Sent; the organisers are reviewing", cls: "bg-g-blue-pastel", tab: "bg-g-blue-pastel", ink: "text-g-blue-text", icon: "clock" },
  changes: { text: "Changes requested", hint: "Read the note, fix it, send it again", cls: "bg-g-yellow-pastel", tab: "bg-g-yellow-pastel", ink: "text-g-yellow-text", icon: "alert" },
  rejected: { text: "Not accepted", hint: "See why, then try again", cls: "bg-g-red-pastel", tab: "bg-g-red-pastel", ink: "text-g-red-text", icon: "alert" },
  done: { text: "Accepted", hint: "Points landed", cls: "bg-g-green-pastel", tab: "bg-g-green-pastel", ink: "text-g-green-text", icon: "check" },
  closed: { text: "Closed", hint: "The deadline has passed", cls: "bg-off-white text-ink-muted", tab: "bg-off-white", ink: "text-ink-muted", icon: "clock" },
};

export function taskLook(bucket: TaskBucket) {
  return LOOK[bucket];
}

export function TaskBadge({ bucket }: { bucket: TaskBucket }) {
  const l = LOOK[bucket];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-bold", l.cls, l.ink)}>
      <HubIcon name={l.icon} size={12} />
      {l.text}
    </span>
  );
}

/** A full-width state row (board 05): icon, state, and what to do next. `extra` is e.g. "+100" on Accepted. */
export function TaskStateRow({ bucket, extra, className }: { bucket: TaskBucket; extra?: string; className?: string }) {
  const l = LOOK[bucket];
  return (
    <p className={cn("flex items-center gap-2 rounded-xl border-2 border-ink px-3 py-2 text-sm", l.cls, className)}>
      <span className={cn("flex items-center gap-1.5 font-bold", l.ink)}>
        <HubIcon name={l.icon} size={16} />
        {l.text}
        {extra ? ` · ${extra}` : ""}
      </span>
      <span className="min-w-0 truncate text-ink-muted">{l.hint}</span>
    </p>
  );
}

export const KIND_LABEL: Record<string, string> = { report: "Assignment", contribution: "Contribution", quest: "Quick quest", showcase: "Showcase" };
