"use client";

import { useEffect, useRef } from "react";
import { animate, hill, prefersStillness, smooth, Spring, swell } from "@/components/liquid";

const STEP = 40;

// From the back to the front: how much higher each layer stands, how fast it moves, its fill.
const LAYERS = [
  { lift: 58, pace: 0.7, phase: 900, className: "fill-navy-glow" },
  { lift: 30, pace: -0.9, phase: 400, className: "fill-steel/60" },
  { lift: 12, pace: 1.1, phase: 1300, className: "fill-accent-bar" },
  { lift: 0, pace: 1, phase: 0, className: "fill-cream" },
] as const;

/**
 * The tide under the sign-in form. `level` runs from 0 to 1 while the form fills up, and it
 * never reaches the form. At 2 it floods the screen, which is where the cream dashboard starts.
 * The surface rises a little under the pointer.
 */
export function Tide({ level }: Readonly<{ level: number }>) {
  const svg = useRef<SVGSVGElement>(null);
  const goal = useRef(level);
  const refresh = useRef<() => void>(undefined);

  useEffect(() => {
    goal.current = level;
    refresh.current?.();
  }, [level]);

  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    const paths = [...root.querySelectorAll("path")];
    const form = root.parentElement?.querySelector("form");
    const surface = new Spring(0, 34, 9);
    const pointer = new Spring(0, 60, 14);
    const interest = new Spring(0, 40, 12);
    let pointedAt: number | null = null;

    const { redraw, stop } = animate((time, step) => {
      const { width, height, top } = root.getBoundingClientRect();
      const floor = height * 0.09;
      const formEnd = form ? form.getBoundingClientRect().bottom - top : height * 0.7;
      // The back layer and its waves stay clear of the form's last line.
      const highest = Math.max(floor * 0.6, Math.min(height - formEnd - 110, height * 0.3));
      const low = Math.min(floor, highest);
      const target =
        goal.current > 1 ? height + 120 : low + (highest - low) * Math.max(0, goal.current);
      surface.step(target, goal.current > 1 ? step * 1.7 : step);
      if (pointedAt !== null) pointer.step(pointedAt, step);
      interest.step(pointedAt === null ? 0 : 1, step);
      LAYERS.forEach((layer, index) => {
        const heights = Array.from({ length: Math.ceil(width / STEP) + 1 }, (_, i) => {
          const at = i * STEP;
          const wave = swell(at * 0.62 + layer.phase, time * layer.pace) * 1.7;
          const drawn = hill(at, pointer.value, 170) * interest.value * (14 + layer.lift * 0.3);
          return height - surface.value - layer.lift - wave - drawn;
        });
        const end = String((heights.length - 1) * STEP);
        const bottom = String(height);
        paths[index]?.setAttribute(
          "d",
          `M0 ${bottom}${smooth(heights, STEP, false)}L${end} ${bottom}Z`,
        );
      });
    });
    refresh.current = redraw;

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "mouse") pointedAt = event.clientX;
    };
    const onPointerLeave = () => {
      pointedAt = null;
    };
    if (!prefersStillness()) {
      window.addEventListener("pointermove", onPointerMove);
      document.documentElement.addEventListener("pointerleave", onPointerLeave);
    }
    window.addEventListener("resize", redraw);
    return () => {
      stop();
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", redraw);
    };
  }, []);

  return (
    <svg ref={svg} className="absolute inset-0 -z-10 size-full" aria-hidden="true">
      {LAYERS.map((layer) => (
        <path key={layer.phase} className={layer.className} />
      ))}
    </svg>
  );
}
