/**
 * Confetti made of code (board 14): `</>`, `{ }`, `#`, `PR` and friends, only for big moments. At most 40 pieces,
 * 1.6 s, gravity and spin with the Web Animations API, falling only inside the element that triggered it. Nothing
 * runs under reduced motion. Client-only.
 */
const BITS = ["</>", "{ }", "#", "PR", "+", "*", "~", ";", "git", "()"];
const COLOURS = ["var(--color-g-blue)", "var(--color-g-red)", "var(--color-g-yellow)", "var(--color-g-green)"];

export function codeConfetti(host: HTMLElement, count = 32) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = host.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:5";
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  host.appendChild(layer);
  const n = Math.min(40, count);
  let left = n;
  for (let i = 0; i < n; i++) {
    const el = document.createElement("span");
    el.textContent = BITS[i % BITS.length];
    el.style.cssText = `position:absolute;left:50%;top:35%;font:800 ${14 + (i % 3) * 4}px var(--font-mono, monospace);color:${COLOURS[i % 4]}`;
    layer.appendChild(el);
    const dx = (Math.random() - 0.5) * box.width * 0.9;
    const up = -(40 + Math.random() * box.height * 0.3);
    const down = box.height * (0.55 + Math.random() * 0.3);
    const spin = (Math.random() - 0.5) * 720;
    el.animate(
      [
        { transform: "translate(-50%, 0) rotate(0deg)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.6}px), ${up}px) rotate(${spin * 0.4}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate(calc(-50% + ${dx}px), ${down}px) rotate(${spin}deg)`, opacity: 0 },
      ],
      { duration: 1600, easing: "cubic-bezier(.2,.6,.4,1)", delay: Math.random() * 120, fill: "forwards" },
    ).onfinish = () => {
      if (--left === 0) layer.remove();
    };
  }
}
