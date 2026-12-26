/**
 * Shared motion helpers for the event hub (board "ZERO2PR · Hub elements", 07 motion system).
 * Client-only: call these from effects.
 */

let visibilityBound = false;

/** One listener for the whole page: every hub loop pauses while the tab is hidden (board 07, rule 4). */
export function bindVisibility() {
  if (visibilityBound || typeof document === "undefined") return;
  visibilityBound = true;
  const sync = () => {
    document.documentElement.dataset.motionPaused = document.hidden ? "true" : "false";
  };
  document.addEventListener("visibilitychange", sync);
  sync();
}
