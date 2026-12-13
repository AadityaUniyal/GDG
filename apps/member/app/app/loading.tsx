import { BlockLoader } from "@gdg/ui/motion/launch-screen";

/** Shown while a GDG Pass page loads: Launchpad's block loader instead of a spinner. */
export default function Loading() {
  return (
    <div className="grid min-h-[50dvh] place-items-center">
      <BlockLoader size={48} label="Loading your pass" />
    </div>
  );
}
