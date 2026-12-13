"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { BuddyAvatar } from "@gdg/ui/buddy/buddy-avatar";
import type { ByteDriver } from "./byte-model";

// The 3D code (three.js + React Three Fiber, ~150 KB gzipped) is a separate chunk, fetched only when a stage
// is about to scroll into view on a device that can run it.
const ByteStage = dynamic(() => import("./byte-stage"), { ssr: false });

/**
 * Whether this device should get 3D Byte. No for: reduced motion, Save-Data, no WebGL, or a low-end device
 * (under 4 GB memory or 4 cores, where the browser reports it). Those visitors keep the 2D Byte.
 */
let cached: boolean | null = null;
function canRun3D() {
  if (cached !== null) return cached;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const lowEnd = (nav.deviceMemory ?? 8) < 4 || (nav.hardwareConcurrency ?? 8) < 4;
  let webgl = false;
  try {
    webgl = !!document.createElement("canvas").getContext("webgl2");
  } catch {
    webgl = false;
  }
  cached = webgl && !lowEnd && !nav.connection?.saveData && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  return cached;
}
const subscribe = (onChange: () => void) => {
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  const handler = () => {
    cached = null;
    onChange();
  };
  mq.addEventListener("change", handler);
  return () => mq.removeEventListener("change", handler);
};

/**
 * 3D Byte with a 2D fallback. The 2D Byte (same character, SVG) is server-rendered as the placeholder, so the
 * layout never jumps; the 3D stage replaces it once loaded. `fallback` overrides the placeholder.
 */
export function Byte3D({ story, camera, className, fallback }: { story?: ByteDriver["story"]; camera?: number; className?: string; fallback?: ReactNode }) {
  const capable = useSyncExternalStore(subscribe, canRun3D, () => false);
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el || !capable) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "400px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [capable]);

  const show3D = capable && near;
  return (
    <div ref={box} className={className}>
      {show3D ? (
        <ByteStage story={story} camera={camera} className="size-full" />
      ) : (
        (fallback ?? (
          <div className="grid size-full place-items-center">
            <BuddyAvatar mood="wave" size={220} />
          </div>
        ))
      )}
    </div>
  );
}
