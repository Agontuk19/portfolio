"use client";

import { useLean } from "@/lib/use-lean";

/** Curved rows of seats around a speaker, seen from above. */
const SEATS = [76, 118, 160, 202, 244].flatMap((radius, row) => {
  const count = 7 + row * 4;
  return Array.from({ length: count }, (_, seat) => {
    const angle = Math.PI * (0.04 + (0.92 * seat) / (count - 1));
    return {
      row,
      // Rounded, so the server and the browser write the same numbers.
      x: Math.round((280 - Math.cos(angle) * radius) * 10) / 10,
      y: Math.round((276 - Math.sin(angle) * radius) * 10) / 10,
    };
  });
});

function Seats({ ripple = false }: Readonly<{ ripple?: boolean }>) {
  return SEATS.map(({ row, x, y }) => (
    <circle
      key={`${String(x)}-${String(y)}`}
      cx={x}
      cy={y}
      r="7.5"
      className={ripple ? "animate-listen" : undefined}
      style={ripple ? { animationDelay: `${String(row * 0.32)}s` } : undefined}
    />
  ));
}

/**
 * A workshop from above. What the speaker says passes through the rows as a slow wave, and
 * with a mouse the seats around it light up. On a touch screen that light wanders by itself.
 */
export function LectureHall({ className }: Readonly<{ className?: string }>) {
  const { stage, follow, leave } = useLean<HTMLDivElement>();
  return (
    <div
      ref={stage}
      onPointerMove={follow}
      onPointerLeave={leave}
      className={className}
      aria-hidden="true"
    >
      <div className="group/stage relative [--px:0.5] [--py:0.5]">
        <svg viewBox="0 0 560 300" className="block w-full">
          <path
            d="M10 276A270 270 0 0 1 550 276"
            fill="none"
            className="stroke-accent-bar"
            strokeWidth="1.25"
            strokeDasharray="2 8"
            strokeLinecap="round"
          />
          <g className="fill-accent-bar">
            <Seats ripple />
          </g>
          <circle cx="280" cy="276" r="24" className="fill-navy" />
          <circle cx="280" cy="276" r="9" className="fill-sand" />
        </svg>
        <svg
          viewBox="0 0 560 300"
          className="fill-sand absolute inset-0 w-full [mask-image:radial-gradient(90px_circle_at_calc(var(--px)*100%)_calc(var(--py)*100%),black_30%,transparent)] opacity-0 transition-opacity duration-300 in-data-near:opacity-100 pointer-coarse:animate-wander pointer-coarse:opacity-100"
        >
          <Seats />
        </svg>
      </div>
    </div>
  );
}
