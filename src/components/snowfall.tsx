import { useEffect, useRef } from "react";

/**
 * Seasonal snowfall drawn on one fixed canvas above the page. It never takes
 * pointer events, stops while the tab is hidden and stays off for visitors who
 * ask for reduced motion.
 */

interface Flake {
  x: number;
  y: number;
  /** Radius in CSS pixels; also drives speed, so small flakes read as far away. */
  r: number;
  speed: number;
  /** Phase and width of the sideways sway. */
  phase: number;
  sway: number;
  alpha: number;
}

const SPRITE_SIZE = 32;

/** Advent to Epiphany: 1 December – 6 January. */
export function isSnowSeason(date = new Date()): boolean {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 6);
}

/** A soft white dot with a cool halo, so it stays visible on linen as well as on photos. */
function makeSprite(): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE_SIZE;
  const ctx = sprite.getContext("2d");
  if (!ctx) return sprite;
  const c = SPRITE_SIZE / 2;
  const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.38, "rgba(255,255,255,0.95)");
  gradient.addColorStop(0.55, "rgba(165,178,192,0.2)");
  gradient.addColorStop(1, "rgba(165,178,192,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return sprite;
}

function makeFlake(width: number, height: number, fromTop: boolean): Flake {
  const depth = Math.random();
  const r = 1.2 + depth * 2.8;
  return {
    x: Math.random() * width,
    y: fromTop ? -10 - Math.random() * 40 : Math.random() * height,
    r,
    speed: 18 + depth * 42,
    phase: Math.random() * Math.PI * 2,
    sway: 8 + Math.random() * 18,
    alpha: 0.55 + depth * 0.45,
  };
}

export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const sprite = makeSprite();
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Roughly one flake per 14 000 px², within sane bounds for phones and wide screens.
      const count = Math.max(35, Math.min(140, Math.round((width * height) / 14000)));
      flakes = Array.from({ length: count }, () => makeFlake(width, height, false));
    };

    const tick = (now: number) => {
      // Clamp the step so a background tab doesn't dump every flake at once on return.
      const dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        f.phase += dt * 0.8;
        if (f.y - f.r > height) flakes[i] = makeFlake(width, height, true);
        const x = f.x + Math.sin(f.phase) * f.sway;
        const size = f.r * 4;
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprite, x - size / 2, f.y - size / 2, size, size);
      }
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    resize();
    start();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] h-full w-full"
    />
  );
}
