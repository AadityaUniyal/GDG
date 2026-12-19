import { ButtonLink } from "@gdg/ui/ui/button";
import { EmptyState } from "@gdg/ui/ui/empty-state";
import { Icon } from "@/components/icons";

/** notFound() inside GDG Pass (e.g. someone else's ticket or certificate): stays in the pass shell, with a way home. */
export default function NotFound() {
  return (
    <div className="rise-in mx-auto max-w-lg rounded-[var(--radius-card)] border-2 border-ink bg-white px-6 shadow-hard">
      <EmptyState
        title="We couldn't find that"
        mood="oops"
        action={
          <span className="flex flex-wrap justify-center gap-3">
            <ButtonLink href="/app" variant="pop">
              Back to your pass <Icon name="arrow" size={18} />
            </ButtonLink>
            <ButtonLink href="/app/tickets" variant="secondary">
              Your tickets
            </ButtonLink>
          </span>
        }
      >
        The page may have moved, or it belongs to another member. Your tickets and certificates are all on your pass.
      </EmptyState>
    </div>
  );
}
