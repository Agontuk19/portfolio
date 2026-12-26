"use client";

import { useState, type PointerEvent } from "react";
import { curve } from "./curve";
import type { Point } from "./periods";

const WIDTH = 1000;
const HEIGHT = 200;
// Room for the light at the highest point, and for the line at zero.
const TOP = 14;
const BOTTOM = 14;

const count = (value: number, one: string, many: string) =>
  `${value.toLocaleString("en")} ${value === 1 ? one : many}`;

/**
 * Visitors over time as a wave. A mouse, a finger or the arrow keys move the light along it,
 * and the words above it tell the numbers.
 */
export function VisitChart({ points }: Readonly<{ points: readonly Point[] }>) {
  const last = points.length - 1;
  const [pointed, setPointed] = useState<number | null>(null);
  const index = Math.min(pointed ?? last, last);
  const point = points[index];
  const most = Math.max(1, ...points.map(({ visitors }) => visitors));
  const heights = points.map(
    ({ visitors }) => HEIGHT - BOTTOM - (visitors / most) * (HEIGHT - TOP - BOTTOM),
  );
  // Runs on level past both ends, so that the tile's own edges cut it off.
  const wave = `M${String(-WIDTH)} ${String(heights[0] ?? HEIGHT)}${curve(heights, WIDTH).replace("M", "L")}H${String(2 * WIDTH)}`;
  const x = last > 0 ? (index / last) * 100 : 100;
  const y = ((heights[index] ?? HEIGHT) / HEIGHT) * 100;
  if (!point) return null;

  const follow = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0) return;
    const at = Math.round(((event.clientX - box.left) / box.width) * last);
    setPointed(Math.min(last, Math.max(0, at)));
  };
  const words = `${count(point.visitors, "visitor", "visitors")}, ${count(point.views, "view", "views")}`;

  return (
    <div className="relative mt-auto pt-6">
      <p className="flex flex-wrap items-baseline justify-between gap-x-4" aria-hidden="true">
        <span>{points[0]?.label}</span>
        <span className="text-right">
          <b className="font-semibold text-white">{point.label}</b>: {words}
        </span>
      </p>
      <div
        className="relative mt-2 -mb-6 h-40 touch-pan-y md:-mb-7 md:h-52"
        onPointerMove={follow}
        onPointerDown={follow}
        onPointerLeave={() => {
          setPointed(null);
        }}
      >
        <div className="animate-grow absolute inset-0 origin-bottom">
          <svg
            viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            aria-hidden="true"
          >
            <path d={`${wave}V${String(HEIGHT)}H${String(-WIDTH)}Z`} className="fill-chip" />
            <path
              d={wave}
              fill="none"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              className="stroke-sand"
            />
          </svg>
          <span
            className="bg-rule absolute bottom-0 w-px transition-[left,top] duration-150 ease-out"
            style={{ left: `${String(x)}%`, top: `${String(y)}%` }}
          />
          <span
            className="bg-sand ring-navy absolute size-3 -translate-1/2 rounded-full ring-3 transition-[left,top] duration-150 ease-out"
            style={{ left: `${String(x)}%`, top: `${String(y)}%` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={last}
          value={index}
          aria-label="Visitors over time"
          aria-valuetext={`${point.label}: ${words}`}
          onChange={(event) => {
            setPointed(Number(event.target.value));
          }}
          onBlur={() => {
            setPointed(null);
          }}
          className="peer pointer-events-none absolute inset-0 size-full opacity-0"
        />
        <span className="pointer-events-none absolute -inset-x-3 top-0 bottom-3 rounded-[18px] peer-focus-visible:ring-2 peer-focus-visible:ring-white" />
      </div>
    </div>
  );
}
