import { BlockLoader } from "@gdg/ui/motion/launch-screen";

/** Shown while a page of the site loads. */
export default function Loading() {
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <BlockLoader size={48} label="Loading" />
    </div>
  );
}
