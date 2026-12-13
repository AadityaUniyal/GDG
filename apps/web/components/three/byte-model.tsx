"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import * as THREE from "three";

/*
 * Byte in 3D, built from primitives so it needs no model file. It follows the 2D SVG (packages/ui/buddy):
 * blue capsule body, white visor, ink eyes, red antenna ball and feet, a green left arm and a yellow right arm.
 * Toon shading plus inverted-hull ink outlines give the same sticker look as the rest of the site.
 *
 * Units: the body is ~2.15 tall, centred on the origin. +z faces the camera.
 */

const INK = "#1e1e1e";
const C = { blue: "#4285f4", red: "#ea4335", green: "#34a853", yellow: "#f9ab00", white: "#ffffff", pink: "#ff7daf", halftone: "#57caff" };
const BLOCK_COLORS = [C.blue, C.red, C.green, C.yellow];

/* ---------- shared geometry and materials (created once) ---------- */

function roundedBox(size: number, radius: number) {
  const s = size / 2 - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-s, -s - radius);
  shape.lineTo(s, -s - radius);
  shape.quadraticCurveTo(s + radius, -s - radius, s + radius, -s);
  shape.lineTo(s + radius, s);
  shape.quadraticCurveTo(s + radius, s + radius, s, s + radius);
  shape.lineTo(-s, s + radius);
  shape.quadraticCurveTo(-s - radius, s + radius, -s - radius, s);
  shape.lineTo(-s - radius, -s);
  shape.quadraticCurveTo(-s - radius, -s - radius, -s, -s - radius);
  const g = new THREE.ExtrudeGeometry(shape, { depth: size - 2 * radius, bevelEnabled: true, bevelSize: radius, bevelThickness: radius, bevelSegments: 4, curveSegments: 6 });
  g.center();
  g.computeVertexNormals();
  return g;
}

let shared: ReturnType<typeof makeShared> | null = null;
function makeShared() {
  // Three-step toon ramp: crisp light, mid and shadow bands like a flat illustration.
  const ramp = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;

  const visor = new THREE.CapsuleGeometry(0.5, 0.5, 8, 24);
  visor.rotateZ(Math.PI / 2);
  const foot = new THREE.CapsuleGeometry(0.14, 0.16, 6, 14);
  foot.rotateZ(Math.PI / 2);
  const smile = new THREE.TorusGeometry(0.13, 0.032, 8, 24, Math.PI);
  smile.rotateZ(Math.PI); // ∪
  const happyEye = new THREE.TorusGeometry(0.1, 0.034, 8, 20, Math.PI); // ∩
  const belly = new THREE.TorusGeometry(0.62, 0.045, 8, 32, Math.PI * 0.6);
  belly.rotateZ(Math.PI * 1.2);

  return {
    ramp,
    body: new THREE.CapsuleGeometry(1, 0.15, 10, 32),
    visor,
    sphere: new THREE.SphereGeometry(1, 24, 16),
    disc: new THREE.CircleGeometry(0.9, 32),
    smile,
    happyEye,
    belly,
    stick: new THREE.CylinderGeometry(0.035, 0.035, 0.42, 10),
    foot,
    arm: new THREE.CapsuleGeometry(0.1, 0.34, 6, 14),
    block: roundedBox(0.62, 0.12),
    outline: new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }),
    ink: new THREE.MeshBasicMaterial({ color: INK }),
    shadow: new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.14, depthWrite: false }),
    toon: new Map<string, THREE.MeshToonMaterial>(),
  };
}
/** Shared geometry and materials, created on first use and reused by every Byte on the page. */
function getShared() {
  if (!shared) shared = makeShared();
  return shared;
}
function toon(color: string) {
  const s = getShared();
  let m = s.toon.get(color);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: s.ramp });
    s.toon.set(color, m);
  }
  return m;
}

type V3 = [number, number, number];

/** A toon-shaded part with an ink outline (a slightly larger back-face copy). */
function Part({ geometry, color, position, rotation, scale = [1, 1, 1], outline = 0.05 }: { geometry: THREE.BufferGeometry; color: string; position?: V3; rotation?: V3; scale?: V3; outline?: number }) {
  const s = getShared();
  const o: V3 = [scale[0] * (1 + outline), scale[1] * (1 + outline), scale[2] * (1 + outline)];
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geometry} material={toon(color)} scale={scale} />
      {outline > 0 && <mesh geometry={geometry} material={s.outline} scale={o} />}
    </group>
  );
}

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

/* ---------- the model ---------- */

export type ByteDriver = {
  /** Pointer position in the window, -1..1 on each axis. */
  pointer: RefObject<{ x: number; y: number }>;
  /** Set to performance.now() to make Byte jump and wave. */
  poke: RefObject<number>;
  /** Story mode: returns the pose and block layout for this frame. Hero mode when absent. */
  story?: () => { pose: Pose; layout: BlockLayout; spin: number };
};

const lerp = THREE.MathUtils.lerp;
const damp = THREE.MathUtils.damp;

export function ByteModel({ pointer, poke, story }: ByteDriver) {
  const s = getShared();
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const openEyes = useRef<THREE.Group>(null);
  const happyEyes = useRef<THREE.Group>(null);
  const antenna = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const exhaust = useRef<THREE.Group>(null);
  const blocks = useRef<(THREE.Group | null)[]>([]);
  // Per-frame animation state; mutated in useFrame, never rendered.
  const anim = useRef({ nextBlink: 2, blink: 0, born: -1, turn: 0, tiltX: 0, happy: 0 });

  useFrame(({ clock }, dt) => {
    const state = anim.current;
    const t = clock.getElapsedTime();
    if (state.born < 0) state.born = t;
    const age = t - state.born;
    const p = pointer.current ?? { x: 0, y: 0 };
    const sinceKick = (performance.now() - (poke.current ?? -1e9)) / 1000;

    // Pose: hero mode waves hello on arrival and when poked; story mode comes from the scroll position.
    const frame = story?.();
    const pose = frame?.pose ?? { ...POSES.idle, wave: age < 2.6 || sinceKick < 2 ? 1 : 0, happy: sinceKick < 1.8 ? 1 : 0 };

    // Root: float, jump when poked, lift and turn from the pose, and look towards the pointer.
    const hop = sinceKick < 0.6 ? Math.sin((sinceKick / 0.6) * Math.PI) * 0.45 : 0;
    const bob = Math.sin(t * 2) * 0.06;
    state.turn = damp(state.turn, pose.turn + p.x * 0.45 + (frame?.spin ?? 0), 6, dt);
    state.tiltX = damp(state.tiltX, -p.y * 0.18, 6, dt);
    if (root.current) {
      root.current.position.y = pose.y + bob + hop;
      root.current.rotation.y = state.turn;
      root.current.rotation.x = state.tiltX;
      root.current.rotation.z = pose.tilt + Math.sin(t * 1.3) * 0.025;
    }
    if (body.current) {
      // Squash on landing.
      const squash = sinceKick > 0.55 && sinceKick < 0.8 ? Math.sin(((sinceKick - 0.55) / 0.25) * Math.PI) * 0.08 : 0;
      body.current.scale.set(1 + squash, 1 - squash, 1 + squash);
    }
    if (shadow.current) {
      const k = 1 - (pose.y + hop + bob) * 0.35;
      shadow.current.scale.set(k, k, 1);
    }

    // Arms.
    if (armL.current) armL.current.rotation.z = damp(armL.current.rotation.z, pose.armL + Math.sin(t * 2.2) * 0.05, 8, dt);
    if (armR.current) {
      const waveTarget = 2.55 + Math.sin(t * 12) * 0.32;
      const hammerTarget = pose.armR + Math.max(0, Math.sin(t * 7)) * 0.9;
      let target = pose.armR + Math.sin(t * 2.2 + 1) * 0.05;
      target = lerp(target, hammerTarget, pose.hammer);
      target = lerp(target, waveTarget, pose.wave);
      armR.current.rotation.z = damp(armR.current.rotation.z, target, pose.wave > 0.5 ? 14 : 8, dt);
    }

    // Face: eyes follow the pointer, blink now and then, turn into ∩ arcs when happy.
    state.happy = damp(state.happy, pose.happy, 10, dt);
    if (eyes.current) {
      eyes.current.position.x = damp(eyes.current.position.x, p.x * 0.06, 8, dt);
      eyes.current.position.y = damp(eyes.current.position.y, p.y * 0.04, 8, dt);
    }
    if (t > state.nextBlink) {
      state.blink = t;
      state.nextBlink = t + 2.5 + Math.random() * 3;
    }
    const blinking = t - state.blink < 0.13;
    if (openEyes.current) {
      openEyes.current.scale.y = blinking ? 0.12 : 1;
      openEyes.current.visible = state.happy < 0.5;
    }
    if (happyEyes.current) happyEyes.current.visible = state.happy >= 0.5;
    // Launch exhaust: puffs under Byte that grow with the Ship chapter's lift and flicker.
    if (exhaust.current) {
      const lift = Math.min(1, Math.max(0, pose.y / POSES.ship.y));
      exhaust.current.visible = lift > 0.05;
      exhaust.current.children.forEach((puff, i) => {
        const k = lift * (0.85 + 0.25 * Math.sin(t * 22 + i * 2.1));
        puff.scale.setScalar(k);
      });
    }
    if (antenna.current) antenna.current.rotation.z = Math.sin(t * 3) * 0.12 - state.turn * 0.15;

    // Blocks: orbit in hero mode, follow the story layout otherwise.
    blocks.current.forEach((b, i) => {
      if (!b) return;
      if (frame) {
        const l = frame.layout[i];
        b.position.set(damp(b.position.x, l.pos[0], 7, dt), damp(b.position.y, l.pos[1], 7, dt), damp(b.position.z, l.pos[2], 7, dt));
        b.rotation.set(damp(b.rotation.x, l.rot[0], 7, dt), damp(b.rotation.y, l.rot[1], 7, dt), damp(b.rotation.z, l.rot[2], 7, dt));
        b.scale.set(damp(b.scale.x, l.scale[0], 7, dt), damp(b.scale.y, l.scale[1], 7, dt), damp(b.scale.z, l.scale[2], 7, dt));
      } else {
        const a = t * 0.45 + (i * Math.PI) / 2;
        const intro = Math.min(1, age / 1.2);
        // Radius and height band are matched to the hero's dashed ring (hero-collage.tsx), so the blocks stay
        // clear of the corner stickers.
        const r = 1.85 * (0.4 + 0.6 * intro);
        // A tilted ring: blocks pass in front of Byte low (at the belly) and behind him high, never across his face.
        b.position.set(Math.cos(a) * r, -0.2 - Math.sin(a) * 0.5 + Math.sin(t * 1.4 + i) * 0.1, Math.sin(a) * r * 0.55);
        b.rotation.set(t * 0.6 + i, t * 0.8 + i * 2, 0);
        b.scale.setScalar(0.85 * intro);
      }
    });
  });

  return (
    <group>
      {/* ground shadow */}
      <mesh ref={shadow} geometry={s.disc} material={s.shadow} position={[0, -1.3, 0]} rotation={[-Math.PI / 2, 0, 0]} />

      <group ref={root}>
        <group ref={body}>
          {/* antenna */}
          <group ref={antenna} position={[0, 1.04, 0]}>
            <Part geometry={s.stick} color={INK} position={[0, 0.21, 0]} outline={0} />
            <Part geometry={s.sphere} color={C.red} position={[0, 0.5, 0]} scale={[0.16, 0.16, 0.16]} outline={0.16} />
          </group>
          {/* feet */}
          <Part geometry={s.foot} color={C.red} position={[-0.38, -1.12, 0.12]} />
          <Part geometry={s.foot} color={C.red} position={[0.38, -1.12, 0.12]} />
          {/* body */}
          <Part geometry={s.body} color={C.blue} scale={[1, 1, 0.8]} outline={0.035} />
          <Part geometry={s.belly} color={C.halftone} position={[0, -0.2, 0.62]} scale={[1, 0.55, 1]} outline={0} />
          {/* visor */}
          <Part geometry={s.visor} color={C.white} position={[0, 0.18, 0.66]} scale={[1, 1, 0.42]} outline={0.04} />
          {/* cheeks */}
          <Part geometry={s.sphere} color={C.pink} position={[-0.56, 0.04, 0.83]} scale={[0.11, 0.065, 0.03]} outline={0} />
          <Part geometry={s.sphere} color={C.pink} position={[0.56, 0.04, 0.83]} scale={[0.11, 0.065, 0.03]} outline={0} />
          {/* eyes */}
          <group ref={eyes}>
            <group ref={openEyes} position={[0, 0.27, 0.86]}>
              {[-0.3, 0.3].map((x) => (
                <group key={x} position={[x, 0, 0]}>
                  <mesh geometry={s.sphere} material={s.ink} scale={[0.13, 0.17, 0.05]} />
                  <mesh geometry={s.sphere} material={toon(C.white)} position={[0.045, 0.065, 0.04]} scale={[0.045, 0.045, 0.02]} />
                </group>
              ))}
            </group>
            <group ref={happyEyes} position={[0, 0.24, 0.87]} visible={false}>
              <mesh geometry={s.happyEye} material={s.ink} position={[-0.3, 0, 0]} />
              <mesh geometry={s.happyEye} material={s.ink} position={[0.3, 0, 0]} />
            </group>
          </group>
          {/* mouth */}
          <mesh geometry={s.smile} material={s.ink} position={[0, 0.05, 0.87]} />
          {/* arms, pivoting at the shoulders */}
          <group ref={armL} position={[-0.97, -0.08, 0.05]} rotation={[0, 0, POSES.idle.armL]}>
            <Part geometry={s.arm} color={C.green} position={[0, -0.27, 0]} />
            <Part geometry={s.sphere} color={C.green} position={[0, -0.56, 0]} scale={[0.17, 0.17, 0.17]} outline={0.14} />
          </group>
          {/* launch exhaust (Ship chapter) */}
          <group ref={exhaust} visible={false}>
            <Part geometry={s.sphere} color={C.yellow} position={[0, -1.36, 0.1]} scale={[0.26, 0.2, 0.26]} outline={0.1} />
            <Part geometry={s.sphere} color={C.red} position={[0, -1.6, 0.1]} scale={[0.18, 0.15, 0.18]} outline={0.12} />
            <Part geometry={s.sphere} color={C.white} position={[0, -1.78, 0.1]} scale={[0.11, 0.1, 0.11]} outline={0.14} />
          </group>
          <group ref={armR} position={[0.97, -0.08, 0.05]} rotation={[0, 0, POSES.idle.armR]}>
            <Part geometry={s.arm} color={C.yellow} position={[0, -0.27, 0]} />
            <Part geometry={s.sphere} color={C.yellow} position={[0, -0.56, 0]} scale={[0.17, 0.17, 0.17]} outline={0.14} />
          </group>
        </group>
      </group>

      {/* the four brand blocks */}
      {BLOCK_COLORS.map((color, i) => (
        <group key={color} ref={(el) => void (blocks.current[i] = el)}>
          <Part geometry={s.block} color={color} outline={0.07} />
        </group>
      ))}
    </group>
  );
}
