"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BuddyAvatar, type Mood } from "@gdg/ui/buddy/buddy-avatar";
import { openBuddy } from "@gdg/ui/buddy/buddy-chat";
import { cn } from "@gdg/ui/ui/cn";

type Goal = "web" | "phone" | "ai" | "unsure";
type Platform = "android" | "both";
type Experience = "none" | "some" | "lots";

type Resource = { label: string; href: string; note: string };
type Track = { name: string; why: string; first: Resource; next?: Resource; ask: string };

/*
 * Every link below was opened and checked on 2026-12-14. None of the pages states a price, so the
 * copy never calls them free. Re-check the links each term.
 */
const R = {
  web: { label: "Learn web development (web.dev)", href: "https://web.dev/learn", note: "Short courses on HTML, CSS, JavaScript, accessibility and more, in order or by topic." },
  android: { label: "Android Basics with Compose", href: "https://developer.android.com/courses/android-basics-compose/course", note: "Google's self-paced Kotlin + Jetpack Compose course, in units with codelabs and quizzes." },
  flutter: { label: "Learn Flutter", href: "https://docs.flutter.dev/get-started/learn-flutter", note: "Starts with Dart, then building Flutter apps that run on Android and iOS." },
  ml: { label: "Machine Learning Crash Course", href: "https://developers.google.com/machine-learning/crash-course", note: "Google's hands-on ML introduction with videos, visualisations and exercises. It lists some prerequisites." },
  firebase: { label: "Firebase fundamentals", href: "https://firebase.google.com/docs/guides", note: "Add sign-in, a database and hosting to what you build." },
  codelabs: { label: "Google Codelabs", href: "https://codelabs.developers.google.com/", note: "Guided, hands-on tutorials across Google's tools. Pick one that looks fun and finish it." },
} satisfies Record<string, Resource>;

function recommend(goal: Goal, platform: Platform | null, exp: Experience): Track {
  switch (goal) {
    case "web":
      return {
        name: "The web",
        why: exp === "none" ? "The fastest way to see your code do something: a browser is all you need." : "You can ship something people can open from a link this week.",
        first: R.web,
        next: R.firebase,
        ask: "Are there any web development events coming up?",
      };
    case "phone":
      return platform === "android"
        ? { name: "Android", why: "Kotlin and Compose are what Google teaches for Android today.", first: R.android, next: R.firebase, ask: "Are there any Android events coming up?" }
        : { name: "Flutter", why: "One codebase for Android and iOS, so your friends on either phone can use it.", first: R.flutter, next: R.firebase, ask: "Are there any Flutter events coming up?" };
    case "ai":
      return exp === "none"
        ? {
            name: "AI, after a little programming",
            why: "The ML course expects some programming first. Get comfortable writing small programs, then start it.",
            first: R.codelabs,
            next: R.ml,
            ask: "Are there any AI or machine learning events coming up?",
          }
        : { name: "AI and machine learning", why: "You already code, so you can go straight to how models learn.", first: R.ml, next: R.codelabs, ask: "Are there any AI or machine learning events coming up?" };
    default:
      return {
        name: "Try a bit of everything",
        why: "Not knowing yet is normal. Finish one small codelab and come to a beginner session; you'll know what you like quickly.",
        first: R.codelabs,
        ask: "What beginner events are coming up?",
      };
  }
}

const GOALS: { v: Goal; label: string; bg: string }[] = [
  { v: "web", label: "A website", bg: "bg-g-blue-pastel" },
  { v: "phone", label: "A phone app", bg: "bg-g-green-pastel" },
  { v: "ai", label: "Something with AI", bg: "bg-g-red-pastel" },
  { v: "unsure", label: "No idea yet", bg: "bg-g-yellow-pastel" },
];

const chip = "rounded-full border-2 border-ink px-4 py-2 font-medium shadow-hard transition-transform hover:-translate-y-0.5 active:translate-y-0";

/** Byte's "what should I learn first?" quiz. Three taps, no sign-in, nothing stored. */
export function LearnQuiz() {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [exp, setExp] = useState<Experience | null>(null);

  const needsPlatform = goal === "phone" && !platform;
  const step = !goal ? 1 : needsPlatform ? 2 : !exp ? 3 : 4;
  const track = goal && exp && !needsPlatform ? recommend(goal, platform, exp) : null;
  const mood: Mood = track ? "celebrate" : step === 1 ? "wave" : "thinking";
  const bubble = track ? `Start with ${track.name}!` : step === 1 ? "What do you want to make?" : step === 2 ? "Which phones?" : "Coded before?";

  // Each answer unmounts the question it belongs to. Move focus to the next question (or the result)
  // so keyboard and screen-reader users aren't dropped back at the top of the page.
  const focusRef = useRef<HTMLElement | null>(null);
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current !== step) focusRef.current?.focus();
    shownStep.current = step;
  }, [step]);
  const focusTarget = (el: HTMLElement | null) => {
    focusRef.current = el;
  };

  const reset = () => {
    setGoal(null);
    setPlatform(null);
    setExp(null);
  };

  return (
    <div className="grid items-start gap-6 md:grid-cols-[18rem_1fr] md:gap-10">
      {/* Phones: a small Byte beside its speech bubble, so the first question is on screen without scrolling. */}
      <div className="relative flex items-center gap-3 md:mx-auto md:grid md:w-full md:max-w-72 md:place-items-center md:pt-10">
        <div
          aria-hidden="true"
          className="order-2 rounded-2xl rounded-bl-md border-2 border-ink bg-white px-3 py-1.5 text-sm font-medium shadow-hard md:absolute md:top-0 md:right-0"
        >
          {bubble}
        </div>
        <BuddyAvatar mood={mood} size={200} className="size-20 shrink-0 md:size-[200px]" />
      </div>

      <div aria-live="polite">
        <p className="font-mono text-sm text-ink-muted uppercase">{track ? "Your starting point" : `Question ${step === 3 && goal !== "phone" ? 2 : step} of ${goal === "phone" ? 3 : 2}`}</p>

        {step === 1 && (
          <fieldset className="mt-3">
            <legend ref={focusTarget} tabIndex={-1} className="text-3xl font-medium outline-none">What would you like to build first?</legend>
            <div className="mt-5 flex flex-wrap gap-3">
              {GOALS.map((g) => (
                <button key={g.v} type="button" onClick={() => setGoal(g.v)} className={cn(chip, g.bg)}>
                  {g.label}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset className="mt-3">
            <legend ref={focusTarget} tabIndex={-1} className="text-3xl font-medium outline-none">Who should be able to use it?</legend>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={() => setPlatform("android")} className={cn(chip, "bg-g-green-pastel")}>Android phones</button>
              <button type="button" onClick={() => setPlatform("both")} className={cn(chip, "bg-g-blue-pastel")}>Android and iPhone</button>
            </div>
          </fieldset>
        )}

        {step === 3 && (
          <fieldset className="mt-3">
            <legend ref={focusTarget} tabIndex={-1} className="text-3xl font-medium outline-none">Have you written code before?</legend>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={() => setExp("none")} className={cn(chip, "bg-g-yellow-pastel")}>Never</button>
              <button type="button" onClick={() => setExp("some")} className={cn(chip, "bg-g-blue-pastel")}>A little, in class</button>
              <button type="button" onClick={() => setExp("lots")} className={cn(chip, "bg-g-green-pastel")}>Yes, I build things</button>
            </div>
          </fieldset>
        )}

        {track && (
          <div className="pop-in mt-3">
            <h2 ref={focusTarget} tabIndex={-1} className="text-4xl font-medium tracking-tight outline-none">{track.name}</h2>
            <p className="mt-3 max-w-xl text-lg text-ink-muted">{track.why}</p>
            <ol className="mt-6 space-y-3">
              {[track.first, track.next].filter((r): r is Resource => Boolean(r)).map((r, i) => (
                <li key={r.href} className="rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4 shadow-hard">
                  <p className="font-mono text-xs text-ink-muted uppercase">{i === 0 ? "Start here" : "Then"}</p>
                  <a href={r.href} target="_blank" rel="noopener noreferrer" className="mt-1 block text-lg font-medium underline underline-offset-4">
                    {r.label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  <p className="mt-1 text-sm text-ink-muted">{r.note}</p>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/events" className={cn(chip, "bg-g-yellow-pastel")}>Find a session near this</Link>
              <button type="button" onClick={() => openBuddy(track.ask)} className={cn(chip, "bg-white")}>Ask Byte what&apos;s coming up</button>
              <button type="button" onClick={reset} className="px-2 py-2 font-medium underline underline-offset-4">Start over</button>
            </div>
          </div>
        )}

        {!track && step > 1 && (
          <button type="button" onClick={reset} className="mt-6 text-sm font-medium underline underline-offset-4">Start over</button>
        )}
      </div>
    </div>
  );
}
