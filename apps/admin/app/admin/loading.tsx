import { BlockLoader } from "@gdg/ui/motion/launch-screen";

/** Shown while a Console page loads. */
export default function Loading() {
  return (
    <div className="grid min-h-[50dvh] place-items-center">
      <BlockLoader size={44} label="Loading" />
    </div>
  );
}
