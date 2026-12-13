"use client";

import { useState } from "react";
import { LaunchScreen } from "@gdg/ui/motion/launch-screen";

/** Replays the launch screen inside a framed window, for review. */
export function LaunchDemo({ label }: { label: string }) {
  const [run, setRun] = useState(0);
  return (
    <div className="flex flex-col gap-3">
      <div className="relative h-80 overflow-hidden rounded-tile border-2 border-ink bg-white shadow-hard">
        <div className="grid h-full place-content-center gap-2 p-6 text-center">
          <p className="text-2xl font-medium tracking-tight">{label} is open</p>
          <p className="text-ink-muted">This is where the app appears.</p>
        </div>
        <LaunchScreen key={run} label={label} once={false} contained />
      </div>
      <button
        type="button"
        onClick={() => setRun((n) => n + 1)}
        className="self-start rounded-full border-2 border-ink bg-white px-4 py-1.5 text-sm font-medium transition-transform hover:-translate-y-0.5"
      >
        ↻ Replay {label}
      </button>
    </div>
  );
}
