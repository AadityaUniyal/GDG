import { reducedMotion } from "./prefs";

const COLORS = ["#4285f4", "#ea4335", "#f9ab00", "#34a853", "#57caff", "#ff7daf", "#ffd427", "#5cdb6d"];

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  w: number;
  h: number;
  color: string;
  shape: 0 | 1 | 2; // rect, circle, pill (the GDG mark's shape)
};

/**
 * A short burst of brand-coloured confetti from (x, y) in viewport px, on a throwaway full-screen
 * canvas that removes itself. No dependency, ~2 s, pointer-events none. Does nothing under reduced motion.
 */
export function confetti({ x = window.innerWidth / 2, y = window.innerHeight / 2, count = 140 } = {}) {
  if (typeof window === "undefined" || reducedMotion()) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", pointerEvents: "none", zIndex: "9999" });
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const pieces: Piece[] = Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 6 + Math.random() * 10;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 7,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      w: 7 + Math.random() * 7,
      h: 5 + Math.random() * 5,
      color: COLORS[(Math.random() * COLORS.length) | 0],
      shape: Math.floor(Math.random() * 3) as 0 | 1 | 2,
    };
  });

  const start = performance.now();
  const DURATION = 2200;
  const tick = (now: number) => {
    const t = now - start;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    const fade = Math.max(0, 1 - Math.max(0, t - DURATION * 0.6) / (DURATION * 0.4));
    for (const p of pieces) {
      p.vy += 0.32; // gravity
      p.vx *= 0.985; // drag
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = "#1e1e1e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (p.shape === 1) ctx.arc(0, 0, p.h / 1.4, 0, Math.PI * 2);
      else if (p.shape === 2) ctx.roundRect(-p.w, -p.h / 2, p.w * 2, p.h, p.h / 2);
      else ctx.rect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (t < DURATION) requestAnimationFrame(tick);
    else canvas.remove();
  };
  requestAnimationFrame(tick);
}
