/*
 * Byte's scroll-story poses and block layouts: plain numbers, no three.js. They live apart from byte-model.tsx so
 * the landing page can import them without pulling three.js into its first-load JavaScript (the 3D code stays a
 * lazy chunk, see byte-3d.tsx).
 */

export type V3 = [number, number, number];

/* ---------- poses ---------- */

/** Everything the scroll story animates, as numbers that can be blended between chapters. */
export type Pose = {
  y: number; // lift
  turn: number; // rotation around y
  tilt: number; // rotation around z
  armL: number; // left arm swing (0 = hanging, negative = outward/up)
  armR: number; // right arm swing (0 = hanging, positive = outward/up)
  wave: number; // 0..1, how much the right arm waves
  hammer: number; // 0..1, right arm hammering
  happy: number; // 0..1, happy eyes
};
export const POSES: Record<"idle" | "learn" | "build" | "ship", Pose> = {
  idle: { y: 0, turn: 0, tilt: 0, armL: -0.35, armR: 0.35, wave: 0, hammer: 0, happy: 0 },
  learn: { y: 0, turn: 0.55, tilt: -0.06, armL: -1.25, armR: 0.3, wave: 0, hammer: 0, happy: 0 },
  build: { y: 0, turn: -0.5, tilt: 0.04, armL: -0.4, armR: 1.4, wave: 0, hammer: 1, happy: 0 },
  ship: { y: 0.55, turn: 0, tilt: 0, armL: -2.6, armR: 2.6, wave: 0, hammer: 0, happy: 1 },
};
export function blendPose(a: Pose, b: Pose, t: number): Pose {
  const out = {} as Pose;
  for (const k of Object.keys(a) as (keyof Pose)[]) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

/* ---------- block layouts (the four brand blocks around Byte) ---------- */

export type BlockLayout = { pos: V3; rot: V3; scale: V3 }[];
const flat: V3 = [1.25, 0.32, 0.95];
export const LAYOUTS: Record<"learn" | "build" | "ship", BlockLayout> = {
  // A stack of books beside Byte.
  learn: [0, 1, 2, 3].map((i) => ({ pos: [-1.75, -1.05 + i * 0.24, 0.1] as V3, rot: [0, 0.3 - i * 0.22, 0] as V3, scale: flat })),
  // A tower Byte is building.
  build: [0, 1, 2, 3].map((i) => ({ pos: [1.45, -0.98 + i * 0.6, 0] as V3, rot: [0, i * 0.3, 0] as V3, scale: [0.92, 0.92, 0.92] as V3 })),
  // The launch pad from the loading screen, under Byte's feet.
  ship: [
    { pos: [-0.36, -1.62, 0.36], rot: [0, 0, 0], scale: [1, 0.55, 1] },
    { pos: [0.36, -1.62, 0.36], rot: [0, 0, 0], scale: [1, 0.55, 1] },
    { pos: [-0.36, -1.62, -0.36], rot: [0, 0, 0], scale: [1, 0.55, 1] },
    { pos: [0.36, -1.62, -0.36], rot: [0, 0, 0], scale: [1, 0.55, 1] },
  ],
};
