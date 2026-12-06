import { useEffect, useRef } from "react";

/**
 * Seasonal snowfall drawn on one fixed canvas above the page. Distant snow is
 * soft dots; the flakes closest to the viewer are real six-armed crystals that
 * turn slowly as they fall. It never takes pointer events, stops while the tab
 * is hidden and stays off for visitors who ask for reduced motion.
 */

interface Flake {
  x: number;
  y: number;
  /** Drawn width in CSS pixels. */
  size: number;
  /** Index into the sprite list; 0 is the soft dot. */
  sprite: number;
  speed: number;
  /** Phase, width and pace of the sideways sway. */
  phase: number;
  sway: number;
  swaySpeed: number;
  angle: number;
  spin: number;
  /** How strongly the wind moves this flake (near flakes more). */
  drift: number;
  alpha: number;
}

const SPRITE_SIZE = 96;
const HALO = "rgba(120,140,165,";

/** Advent to Epiphany: 1 December – 6 January. */
export function isSnowSeason(date = new Date()): boolean {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 6);
}

function blankSprite(): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE_SIZE;
  return [sprite, sprite.getContext("2d")];
}

/** A soft white dot with a cool halo, so it stays visible on linen as well as on photos. */
function dotSprite(): HTMLCanvasElement {
  const [sprite, ctx] = blankSprite();
  if (!ctx) return sprite;
  const c = SPRITE_SIZE / 2;
  const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.38, "rgba(255,255,255,0.95)");
  gradient.addColorStop(0.55, `${HALO}0.2)`);
  gradient.addColorStop(1, `${HALO}0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return sprite;
}

/**
 * One crystal design: side branches along each arm as [position, length]
 * (fractions of the arm), plus optional centre plate and tip dots.
 */
interface Crystal {
  branches: [number, number][];
  plate?: number;
  tips?: boolean;
  weight: number;
}

const CRYSTALS: Crystal[] = [
  {
    branches: [
      [0.45, 0.3],
      [0.72, 0.2],
    ],
    weight: 5,
  },
  { branches: [[0.62, 0.36]], plate: 0.26, weight: 5 },
  {
    branches: [
      [0.34, 0.2],
      [0.58, 0.3],
      [0.82, 0.16],
    ],
    tips: true,
    weight: 4.5,
  },
  { branches: [], plate: 0.34, tips: true, weight: 6 },
  {
    branches: [
      [0.5, 0.42],
      [0.5, 0.2],
    ],
    plate: 0.16,
    weight: 4.5,
  },
];

function crystalSprite(design: Crystal): HTMLCanvasElement {
  const [sprite, ctx] = blankSprite();
  if (!ctx) return sprite;
  const c = SPRITE_SIZE / 2;
  const arm = c * 0.84;

  const trace = () => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      ctx.moveTo(c, c);
      ctx.lineTo(c + cos * arm, c + sin * arm);
      for (const [pos, len] of design.branches) {
        const bx = c + cos * arm * pos;
        const by = c + sin * arm * pos;
        for (const side of [-1, 1]) {
          const b = a + (side * Math.PI) / 3;
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(b) * arm * len, by + Math.sin(b) * arm * len);
        }
      }
    }
    if (design.plate) {
      const r = arm * design.plate;
      for (let i = 0; i <= 6; i++) {
        const a = (Math.PI / 3) * i;
        const x = c + Math.cos(a) * r;
        const y = c + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    if (design.tips) {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * arm, c + Math.sin(a) * arm, design.weight * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Cool underlay first: it is what makes a white crystal readable on a light page.
  ctx.strokeStyle = ctx.fillStyle = `${HALO}0.5)`;
  ctx.lineWidth = design.weight + 5;
  ctx.filter = "blur(2px)";
  trace();
  ctx.filter = "none";
  ctx.strokeStyle = ctx.fillStyle = "#fff";
  ctx.lineWidth = design.weight;
  trace();
  return sprite;
}

function makeFlake(width: number, height: number, fromTop: boolean): Flake {
  const depth = Math.random();
  // About a fifth of the snow is close enough to show its shape.
  const crystal = Math.random() < 0.22;
  const size = crystal ? 11 + depth * 13 : 4 + depth * 9;
  return {
    x: Math.random() * width,
    y: fromTop ? -30 - Math.random() * 60 : Math.random() * height,
    size,
    sprite: crystal ? 1 + Math.floor(Math.random() * CRYSTALS.length) : 0,
    speed: crystal ? 26 + depth * 30 : 16 + depth * 40,
    phase: Math.random() * Math.PI * 2,
    sway: crystal ? 14 + Math.random() * 26 : 6 + Math.random() * 16,
    swaySpeed: 0.5 + Math.random() * 0.8,
    angle: Math.random() * Math.PI * 2,
    spin: crystal ? (Math.random() - 0.5) * 1.1 : 0,
    drift: 0.4 + depth * 0.6,
    alpha: crystal ? 0.75 + depth * 0.25 : 0.5 + depth * 0.5,
  };
}

export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const sprites = [dotSprite(), ...CRYSTALS.map(crystalSprite)];
    let dpr = 1;
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;
    let time = 0;

    const resize = () => {
      // Phones fire resize when the address bar slides away; keep the snow in place then.
      const sameWidth = window.innerWidth === width;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      if (sameWidth && flakes.length) return;
      // Roughly one flake per 13 000 px², within sane bounds for phones and wide screens.
      const count = Math.max(40, Math.min(150, Math.round((width * height) / 13000)));
      flakes = Array.from({ length: count }, () => makeFlake(width, height, false));
    };

    const tick = (now: number) => {
      // Clamp the step so a background tab doesn't dump every flake at once on return.
      const dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
      time += dt;
      // A slow breeze that swells and eases, with the odd gust on top.
      const wind = Math.sin(time * 0.13) * 14 + Math.sin(time * 0.41 + 1.7) * 7;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        f.x += wind * f.drift * dt;
        f.phase += dt * f.swaySpeed;
        f.angle += f.spin * dt;
        if (f.y - f.size > height) {
          flakes[i] = makeFlake(width, height, true);
          continue;
        }
        if (f.x < -40) f.x += width + 80;
        else if (f.x > width + 40) f.x -= width + 80;

        const x = f.x + Math.sin(f.phase) * f.sway;
        ctx.globalAlpha = f.alpha;
        if (f.sprite === 0) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.drawImage(sprites[0], x - f.size / 2, f.y - f.size / 2, f.size, f.size);
        } else {
          const cos = Math.cos(f.angle) * dpr;
          const sin = Math.sin(f.angle) * dpr;
          ctx.setTransform(cos, sin, -sin, cos, x * dpr, f.y * dpr);
          ctx.drawImage(sprites[f.sprite], -f.size / 2, -f.size / 2, f.size, f.size);
        }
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
