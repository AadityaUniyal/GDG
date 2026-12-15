import type { Metadata } from "next";
import { LearnQuiz } from "@/components/learn-quiz";
import { MonoLabel } from "@gdg/ui/ui/mono-label";

export const metadata: Metadata = {
  title: "Where do I start?",
  description: "Answer three quick questions and Byte suggests what to learn first, with Google's own learning paths.",
};

export default function StartPage() {
  return (
    <section aria-labelledby="start" className="relative overflow-hidden border-b-2 border-ink bg-g-blue-pastel">
      <div aria-hidden="true" className="absolute inset-0 bg-dots" />
      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <MonoLabel className="rise-in">{"// three taps, no sign-in"}</MonoLabel>
        <h1 id="start" className="rise-in mt-3 max-w-3xl text-4xl font-medium tracking-tight text-balance sm:text-6xl">
          Where do I start?
        </h1>
        <p className="rise-in mt-4 max-w-xl text-lg text-ink-muted">
          Byte asks what you want to build and suggests one place to begin. Nothing you pick is saved.
        </p>
        <div className="mt-8 sm:mt-12">
          <LearnQuiz />
        </div>
      </div>
    </section>
  );
}
