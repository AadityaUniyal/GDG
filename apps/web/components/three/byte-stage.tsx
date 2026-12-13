"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { ByteModel, type ByteDriver } from "./byte-model";

/** Pointer position across the whole window (-1..1), shared by every Byte stage on the page. */
const pointer = { current: { x: 0, y: 0 } };
let listening = false;
function trackPointer() {
  if (listening) return;
  listening = true;
  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    },
    { passive: true },
  );
}

/**
 * A WebGL canvas with 3D Byte. Renders frames only while the stage is on screen, so it costs nothing once
 * scrolled past. Click (or tap) Byte and it jumps and waves. Decorative: hidden from screen readers.
 */
export default function ByteStage({ story, camera = 9, className }: { story?: ByteDriver["story"]; camera?: number; className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const poke = useRef(-1e9);
  const [onScreen, setOnScreen] = useState(true);

  useEffect(() => {
    trackPointer();
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} aria-hidden="true" className={className} onPointerDown={() => (poke.current = performance.now())} style={{ cursor: "pointer", touchAction: "pan-y" }}>
      <Canvas
        frameloop={onScreen ? "always" : "never"}
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.25, camera], fov: 34 }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      >
        <ambientLight intensity={1.15} />
        <directionalLight position={[3, 4, 5]} intensity={1.9} />
        <ByteModel pointer={pointer} poke={poke} story={story} />
      </Canvas>
    </div>
  );
}
