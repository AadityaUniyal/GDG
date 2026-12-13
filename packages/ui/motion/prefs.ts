/** Motion preferences, read at call time (users can change them while the page is open). */
export function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Pointer-following effects only make sense with a mouse or trackpad, and only when motion is welcome. */
export function pointerMotionOk(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches && !reducedMotion();
}
