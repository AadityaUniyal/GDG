"use client";

import { useEffect } from "react";
import { confetti } from "@gdg/ui/motion/confetti";

/** One burst of confetti when someone lands on their brand-new GDG Pass. Timer-started, so a dev double-run is harmless. */
export function WelcomeBurst() {
  useEffect(() => {
    const t = window.setTimeout(() => confetti({}), 250);
    return () => window.clearTimeout(t);
  }, []);
  return null;
}
