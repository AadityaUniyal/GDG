import { ButtonLink } from "@gdg/ui/ui/button";
import { EmptyState } from "@gdg/ui/ui/empty-state";
import { socialLinks } from "@/components/nav";

const instagram = socialLinks.find((s) => s.label === "Instagram");

/** Shown wherever there's nothing on the calendar: gives people somewhere to go instead of a dead end. */
export function NoEventsYet({ title = "Nothing on the calendar right now" }: { title?: string }) {
  return (
    <EmptyState
      title={title}
      action={
        <div className="flex flex-wrap justify-center gap-3">
          {instagram && (
            <ButtonLink href={instagram.href} variant="pop" target="_blank" rel="noopener noreferrer">
              Follow us on Instagram
              <span className="sr-only"> (opens in a new tab)</span>
            </ButtonLink>
          )}
          <ButtonLink href="/start" variant="secondary">
            Where do I start?
          </ButtonLink>
        </div>
      }
    >
      New events are announced on Instagram first. Meanwhile, Byte can suggest something to learn.
    </EmptyState>
  );
}
