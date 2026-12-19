"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { CIcon } from "./icons";

/**
 * Phones: the rail folds into a <details> menu. It lives in the persistent layout, so without this it stays open
 * after a link is tapped and covers the top of the next page.
 */
export function MobileMenu({ children }: { children: ReactNode }) {
  return (
    <details className="console-menu mt-2 lg:hidden">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-xl bg-white/10 px-3 font-medium">
        Menu <CIcon name="down" />
      </summary>
      {/* usePathname can suspend under cacheComponents (dynamic params); only this invisible watcher waits, never the menu. */}
      <Suspense fallback={null}>
        <CloseOnNavigate />
      </Suspense>
      {children}
    </details>
  );
}

/** Renders an empty marker and closes the <details> around it whenever the route changes. */
function CloseOnNavigate() {
  const marker = useRef<HTMLSpanElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    const menu = marker.current?.closest("details");
    if (menu) menu.open = false;
  }, [pathname]);
  return <span ref={marker} hidden />;
}
