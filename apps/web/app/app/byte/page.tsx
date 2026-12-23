import type { Metadata } from "next";
import { Suspense } from "react";
import { BuddyAvatar } from "@gdg/ui/buddy/buddy-avatar";
import { PageHeader } from "@/components/pass/page-header";
import { firstName, getMember } from "@/lib/member";
import { AskByte } from "./ask-byte";

export const metadata: Metadata = { title: "Ask Byte" };

export default function BytePage() {
  return (
    <div className="space-y-6">
      <PageHeader icon="bot" tone="bg-white" eyebrow="Your chapter buddy" title="Ask Byte" />
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <section className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-hard sm:p-6">
          <div className="flex items-center gap-4">
            <BuddyAvatar mood="wave" size={88} />
            <div>
              <Suspense fallback={<p className="text-xl font-medium">Hey!</p>}>
                <Greeting />
              </Suspense>
              <p className="text-ink-muted">I know the calendar, how registration works and who runs the chapter. Pick a question or ask your own.</p>
            </div>
          </div>
          <AskByte />
        </section>
        <aside className="space-y-4">
          <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-g-blue-pastel p-4">
            <p className="font-medium">What Byte knows</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              <li>Upcoming and past events</li>
              <li>How tickets, waitlists and check-in work</li>
              <li>Who the organisers are</li>
              <li>Where to follow the chapter</li>
            </ul>
          </div>
          <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4 text-sm text-ink-muted">
            Byte runs on Amazon Nova through AWS, with a daily limit. It can be wrong: check dates on the event page. Don&apos;t share passwords or personal details in chat.
          </div>
        </aside>
      </div>
    </div>
  );
}

async function Greeting() {
  const { user } = await getMember();
  return <p className="text-xl font-medium">Hey {firstName(user.name)}! 👋</p>;
}
