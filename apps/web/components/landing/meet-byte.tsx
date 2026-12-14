"use client";

import Link from "next/link";
import { useState } from "react";
import { BuddyAvatar, type Mood } from "@gdg/ui/buddy/buddy-avatar";
import { openBuddy } from "@gdg/ui/buddy/buddy-chat";
import { cn } from "@gdg/ui/ui/cn";

const QUESTIONS = [
  { q: "What's happening this month?", bg: "bg-g-blue-pastel" },
  { q: "How do I get my ticket?", bg: "bg-g-green-pastel" },
  { q: "Any hackathons coming up?", bg: "bg-g-red-pastel" },
  { q: "How can I join the core team?", bg: "bg-g-yellow-pastel" },
] as const;

/** Landing-page introduction to the buddy bot. Each question opens the chat and asks it. */
export function MeetByte() {
  const [mood, setMood] = useState<Mood>("idle");

  return (
    <section aria-labelledby="meet-byte" className="relative overflow-hidden border-y-2 border-ink bg-g-blue-pastel">
      <div aria-hidden="true" className="absolute inset-0 bg-dots" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1fr_1.2fr]">
        {/* Stage */}
        <div className="reveal relative mx-auto grid aspect-square w-full max-w-[340px] place-items-center">
          <div aria-hidden="true" className="absolute inset-4 rounded-full border-2 border-ink bg-g-yellow-ht" />
          <div aria-hidden="true" className="absolute inset-10 rounded-full border-2 border-dashed border-ink/50 animate-spin-slow" />
          <div aria-hidden="true" className="absolute top-2 right-0 rounded-2xl rounded-bl-md border-2 border-ink bg-white px-3 py-1.5 text-sm font-medium shadow-hard">
            {mood === "point" ? "That one? Good pick!" : mood === "happy" ? "Hi there!" : mood === "wave" ? "On it! 💬" : "Ask me anything!"}
          </div>
          <button
            type="button"
            onClick={() => {
              setMood("wave");
              openBuddy();
            }}
            onPointerEnter={() => setMood("happy")}
            onPointerLeave={() => setMood("idle")}
            aria-label="Open chat with Byte"
            className="relative transition-transform hover:scale-105"
          >
            <BuddyAvatar mood={mood} size={200} />
          </button>
        </div>

        {/* Copy */}
        <div>
          <p className="reveal font-mono text-sm tracking-wide text-ink-muted uppercase">{"// say hi"}</p>
          <h2 id="meet-byte" className="reveal-clip mt-2 text-4xl font-medium tracking-tight sm:text-5xl">
            Meet <span className="marker">Byte</span>, your GDG buddy
          </h2>
          <p className="reveal mt-4 max-w-lg text-lg text-ink-muted">
            Byte lives in the corner of every page. Ask what&apos;s on, how registration works or where your ticket went. It answers
            from our live event calendar, so it won&apos;t make up a date.
          </p>
          <ul className="reveal mt-6 flex flex-wrap gap-2.5">
            {QUESTIONS.map(({ q, bg }) => (
              <li key={q}>
                <button
                  type="button"
                  onClick={() => {
                    setMood("wave");
                    openBuddy(q);
                  }}
                  onPointerEnter={() => setMood("point")}
                  onPointerLeave={() => setMood("idle")}
                  onFocus={() => setMood("point")}
                  onBlur={() => setMood("idle")}
                  className={cn("rounded-full border-2 border-ink px-4 py-2 font-medium shadow-hard transition-transform hover:-translate-y-0.5 active:translate-y-0", bg)}
                >
                  {q}
                </button>
              </li>
            ))}
          </ul>
          <p className="reveal mt-6">
            <Link href="/start" className="font-medium underline underline-offset-4">
              New to coding? Let Byte suggest where to start →
            </Link>
          </p>
          <p className="reveal mt-6 font-mono text-xs tracking-wide text-ink-muted uppercase">Answers come from the chapter&apos;s own event data</p>
        </div>
      </div>
    </section>
  );
}
