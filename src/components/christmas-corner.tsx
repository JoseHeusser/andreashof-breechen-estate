/**
 * A sprig of fir with berries and two baubles, tucked into a bottom corner of
 * the window during the Christmas season. Purely decorative. On phones it is
 * mirrored into the bottom-right corner, because the chat button owns the
 * bottom-left there; it sits under the offers button if that one is shown.
 */

const FIR = "#4B6147";
const FIR_DARK = "#35483A";
const FIR_LIGHT = "#7A8B72";
const TWIG = "#6B5340";
const RED = "#9B3B32";
const GOLD = "#C2A25A";

interface Sprig {
  /** Start point, heading in degrees (0 = right, -90 = up), length, bend in degrees. */
  from: [number, number];
  heading: number;
  length: number;
  bend: number;
  needle: number;
  color: string;
}

/** The corner is the bottom-left of a 260 × 230 box. */
const ORIGIN: [number, number] = [-6, 236];

const SPRIGS: Sprig[] = [
  { from: ORIGIN, heading: -74, length: 178, bend: 16, needle: 25, color: FIR_DARK },
  { from: ORIGIN, heading: -12, length: 218, bend: -14, needle: 26, color: FIR_DARK },
  { from: ORIGIN, heading: -43, length: 236, bend: 6, needle: 29, color: FIR },
  { from: ORIGIN, heading: -58, length: 132, bend: -18, needle: 21, color: FIR_LIGHT },
  { from: ORIGIN, heading: -27, length: 150, bend: 18, needle: 21, color: FIR_LIGHT },
];

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Stem plus needles for one sprig, as two SVG path strings. */
function sprigPaths(s: Sprig): { stem: string; needles: string } {
  const steps = Math.round(s.length / 7);
  let [x, y] = s.from;
  let stem = `M${x.toFixed(1)} ${y.toFixed(1)}`;
  let needles = "";
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const heading = rad(s.heading + s.bend * t);
    x += Math.cos(heading) * (s.length / steps);
    y += Math.sin(heading) * (s.length / steps);
    stem += `L${x.toFixed(1)} ${y.toFixed(1)}`;
    if (i < 3) continue;
    // Needles lean forward and get shorter towards the tip.
    const len = s.needle * (1 - 0.55 * t) * (i % 2 ? 1 : 0.86);
    for (const side of [-1, 1]) {
      const a = heading + side * rad(34 + 10 * t);
      needles += `M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(a) * len).toFixed(1)} ${(Math.sin(a) * len).toFixed(1)}`;
    }
    if (i === steps)
      needles += `M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(heading) * len).toFixed(1)} ${(Math.sin(heading) * len).toFixed(1)}`;
  }
  return { stem, needles };
}

function Bauble({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={color} />
      <path
        d={`M${x - r} ${y}a${r} ${r} 0 0 0 ${2 * r} 0a${r} ${r * 0.42} 0 0 1 ${-2 * r} 0z`}
        fill="#000"
        opacity="0.14"
      />
      <ellipse
        cx={x - r * 0.36}
        cy={y - r * 0.4}
        rx={r * 0.22}
        ry={r * 0.34}
        fill="#fff"
        opacity="0.5"
        transform={`rotate(-32 ${x - r * 0.36} ${y - r * 0.4})`}
      />
      <rect
        x={x - r * 0.26}
        y={y - r - r * 0.3}
        width={r * 0.52}
        height={r * 0.36}
        rx="1"
        fill={GOLD}
      />
      <circle
        cx={x}
        cy={y - r - r * 0.42}
        r={r * 0.2}
        fill="none"
        stroke={GOLD}
        strokeWidth="1.2"
      />
    </g>
  );
}

export function ChristmasCorner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 260 230"
      className="pointer-events-none fixed bottom-0 right-0 z-[45] w-[128px] -scale-x-100 md:right-auto md:left-0 md:z-[55] md:scale-x-100 drop-shadow-[0_2px_5px_rgba(44,42,38,0.22)] sm:w-[170px] lg:w-[215px]"
    >
      {SPRIGS.map((s, i) => {
        const { stem, needles } = sprigPaths(s);
        return (
          <g key={i} fill="none" strokeLinecap="round">
            <path d={needles} stroke={s.color} strokeWidth="2.1" />
            <path d={stem} stroke={TWIG} strokeWidth="2.4" />
          </g>
        );
      })}
      <Bauble x={118} y={176} r={17} color={RED} />
      <Bauble x={52} y={128} r={12.5} color={GOLD} />
      {/* Berries where the sprigs meet */}
      <g>
        <circle cx="24" cy="204" r="8.5" fill={RED} />
        <circle cx="40" cy="214" r="7.5" fill="#B0463B" />
        <circle cx="29" cy="220" r="7" fill="#86302A" />
        <circle cx="21.5" cy="201" r="2.2" fill="#fff" opacity="0.45" />
        <circle cx="38" cy="211.5" r="1.9" fill="#fff" opacity="0.45" />
      </g>
    </svg>
  );
}
