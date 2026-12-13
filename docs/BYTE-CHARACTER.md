# Byte: character brief and rig spec

Byte is the chapter's buddy and avatar. It appears in the chat launcher on every page, on the landing ("Meet Byte"),
in GDG Pass (`/app/byte`) and in the Console (`/admin/byte`). This file is the brief for the Figma character sheet
and the Rive rig. It is also the contract the code already follows.

**Where things stand (2026-12-13).**
- The reference rig is live as SVG + CSS in `packages/ui/buddy/buddy-avatar.tsx` and `packages/ui/styles/brand.css` (`.buddy-*`).
- That SVG has all eight states below. Each arm is a two-layer shoulder rig with mitt hands and a pointing finger.
- The Figma sheet and the Rive file have not been made yet. When the `.riv` file exists, it replaces the SVG. The SVG stays as the fallback.

## 1. Character

| | |
|---|---|
| Who | A small, upbeat helper bot. It's curious and quick, not a mascot that performs. It shows you where to go, then gets out of the way. |
| Shape | One rounded-rectangle body (aspect about 80 × 86) with a white visor face that takes up about 45% of the body's height. Short arms with round mitts, and stubby red feet. The antenna ends in a bulb that cycles through the four brand colours. |
| Palette | Body `#4285F4` with a `#57CAFF` belly arc. Left arm `#34A853`, right arm `#F9AB00`, feet `#EA4335`, cheeks `#FF7DAF`. Outline `#1E1E1E` at 2.5–3 px for every 120 px of height. |
| Rules | Built from brand shapes only. It is original work: no Android robot, no Google product mascot. Keep the outline weight constant at every size. It must read at 50 px (chat launcher). |
| Voice | It speaks in short sentences and gives facts from chapter data. Never "As an AI…". |

## 2. States (the contract)

These names are `Mood` in `buddy-avatar.tsx`. The Rive state machine must use the same names, in the same order (§4).

| # | State | Body | Arms and hands | Face | Used when |
|---|---|---|---|---|---|
| 0 | `idle` | Slow float (3.2 s) | Hanging, gentle opposite-phase sway | Eyes track the cursor, blink every ~4.6 s | Default |
| 1 | `wave` | Float | Right arm up (−131°), fast wave burst, then a lazy wave | Happy arcs, sparkles | Chat opened from a prompt; GDG Pass greeting |
| 2 | `point` | Float | Right arm out (−66°), finger extended, small jab | Eyes look along the arm | Byte's reply contains a link; a question chip is hovered |
| 3 | `thinking` | Float | Left mitt on the chin (−90°), tapping | Eyes up-right, thinking dots, antenna blinks fast | Waiting for the first token |
| 4 | `talking` | Float | Both hands gesture, out of phase | Mouth flaps | Tokens streaming |
| 5 | `happy` | Two hops | Arms open (±28°) | Happy arcs, sparkles | Reply finished; hover |
| 6 | `celebrate` | Three hops | Both arms up (±125°), cheering | Happy arcs, sparkles, antenna cycles fast | Badge earned, registration confirmed (to wire up) |
| 7 | `oops` | Shake | Shrug (±48°) | X eyes, small frown | Error or offline |

Angles are relative to the resting arm. Pivots sit at the shoulders: left (22, 74), right (98, 74) in the 120 × 130 viewBox.
Pose changes spring with `cubic-bezier(0.34, 1.56, 0.64, 1)` over 460 ms, so the arms overshoot a little and settle.

## 3. Figma file

Make one file, "Byte character", with four pages:

1. **Model sheet**: front, three-quarter and side views at 480 px tall. Mark construction lines, the outline weight and the palette swatches.
2. **Expressions**: every eye and mouth combination from §2, plus blink frames (open, half, closed).
3. **Hands**: the mitt from front and side, the pointing finger, a fist (for celebrate), and an open palm (for the wave burst).
4. **Poses**: all eight states from §2 as key poses, each on a 480 × 520 frame named after its state.

Name the layers after the Rive bones (§4) so the import keeps the hierarchy:
`root / body / visor / eyes / mouth / antenna / arm_l / hand_l / arm_r / hand_r / finger_r / feet`.
Export each part as a separate vector with outlines expanded.

## 4. Rive rig

- **Artboard**: `Byte`, 240 × 260, origin at the feet.
- **Bones**: `root → body → (visor, antenna, arm_l → hand_l, arm_r → hand_r → finger_r)`. `feet` stay on `root` so the body can hop while the feet stay planted.
- **State machine** `byte`, with these inputs:
  - `mood`: Number 0–7, in the order of §2.
  - `lookX` and `lookY`: Number −100 to 100. These drive the eyes through a 1D or 2D blend.
  - `tap`: Trigger. It plays a one-shot boop when someone clicks the launcher.
- **Layers**:
  - Body: idle float, plus the hop and shake one-shots.
  - Arms: one state per `mood`. Use 300–460 ms blended transitions with overshoot.
  - Face: eyes, mouth and blink. Blink runs on its own looping timeline.
  - Look: the eyes blend.
- **Budget**: under 60 KB `.riv` and under 40 bones. No raster images.
- **File**: `apps/web/public/byte/byte.riv`. The site app is the microfrontends default app, so `/byte/byte.riv` resolves for GDG Pass and the Console too.

## 5. Runtime plan (when the `.riv` exists)

1. Add `@rive-app/react-canvas` to `packages/ui`. Check the current `useRive` and `useStateMachineInput` API in its docs before wiring it.
2. Make a new `ByteCharacter` component with the same props as `BuddyAvatar` (`mood`, `size`, `track`). It does three things:
   - lazy-loads the Rive runtime on the client only;
   - maps `mood` to the `mood` input through `MOODS.indexOf(mood)`;
   - feeds the pointer position into `lookX` and `lookY`.
3. Fall back to the SVG `BuddyAvatar` in any of these cases: `prefers-reduced-motion`, the `.riv` file fails to load, WebGL/canvas is unavailable, or the first render is still on the server.
4. Keep it decorative (`aria-hidden`). Every state also has text in the chat, so nothing depends on seeing the motion.
5. Swap the five call sites (chat launcher, chat header, Meet Byte, GDG Pass Byte page, Console Byte page) to `ByteCharacter`.

## 6. Checks

- Every state reads at 50 px and at 200 px.
- With reduced motion on, the poses still show, but nothing loops and nothing hops.
- The launcher on mobile clears the GDG Pass tab bar (`aboveTabBar`).
- The chat stays usable if the `.riv` is slow. The SVG shows first, then the Rive canvas fades in.
