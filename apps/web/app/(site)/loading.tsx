import { BlockLoader } from "@gdg/ui/motion/launch-screen";

/**
 * Shown while a page of the site loads. Even prerendered pages paint this for a moment before their content swaps
 * in, so it is a full screen tall: the footer starts below the fold instead of jumping down when the page arrives
 * (that jump was a 0.29 layout shift on the home page).
 */
export default function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <BlockLoader size={48} label="Loading" />
    </div>
  );
}
