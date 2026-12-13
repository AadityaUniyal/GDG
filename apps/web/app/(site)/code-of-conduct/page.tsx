import type { Metadata } from "next";

export const metadata: Metadata = { title: "Code of Conduct" };

export default function CodeOfConductPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-4xl font-medium">Code of Conduct</h1>
      <div className="mt-6 space-y-4 text-lg">
        <p>Our events and online spaces must be welcoming, safe and harassment-free for everyone.</p>
        <p className="rounded-xl border-2 border-dashed border-ink p-4 text-base text-ink-muted">
          Draft: adopt the official Google Developer Groups community guidelines and add the chapter&apos;s reporting
          contact before launch.
        </p>
      </div>
    </div>
  );
}
