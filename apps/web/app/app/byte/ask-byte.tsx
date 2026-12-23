"use client";

import { openBuddy } from "@gdg/ui/buddy/buddy-chat";

const PROMPTS = [
  "What's the next event?",
  "How do I get a certificate?",
  "When do I lose my waitlist spot?",
  "Any hackathons coming up?",
  "Who are the organizers?",
  "How do badges and streaks work?",
];

/** Opens the shared Byte panel with a question, so chat history stays in one place across pages. */
export function AskByte() {
  return (
    <div className="mt-6">
      <p className="font-mono text-xs text-ink-muted uppercase">Try asking</p>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {PROMPTS.map((q) => (
          <li key={q}>
            <button
              type="button"
              onClick={() => openBuddy(q)}
              className="w-full rounded-2xl border-2 border-ink bg-off-white px-4 py-3 text-left font-medium transition-transform hover:-translate-y-0.5 hover:bg-g-yellow-pastel"
            >
              {q}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => openBuddy()} className="press mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-ink px-5 font-medium text-white">
        Open chat
      </button>
    </div>
  );
}
