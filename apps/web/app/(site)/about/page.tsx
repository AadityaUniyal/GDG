import type { Metadata } from "next";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-4xl font-medium">About us</h1>
      <div className="mt-6 space-y-4 text-lg">
        <p>
          Google Developer Groups on Campus Graphic Era University is a student-run community for anyone interested
          in building with technology. We are part of the Google Developer Groups program.
        </p>
        <p className="rounded-xl border-2 border-dashed border-ink p-4 text-base text-ink-muted">
          Draft: the content team should replace this page with the chapter&apos;s mission, faculty advisor and
          history before launch.
        </p>
      </div>
    </div>
  );
}
