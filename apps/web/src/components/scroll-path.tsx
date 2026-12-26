"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/motion/reduced-motion";

type Layout = Readonly<{
  width: number;
  height: number;
  /** Top of the open room above the section's content. */
  room: number;
  /** Where the line comes to rest, beside the section heading. */
  end: Readonly<{ x: number; y: number }>;
}>;

/**
 * The line along the hero's curve meets the hero's bottom edge at the centre of the page,
 * heading right. This one leaves from there in the same direction, hooks back, runs left
 * through the open room, then turns down to rest beside the section heading.
 */
export function pathFor({ width, room, end }: Layout): string {
  const centre = width / 2;
  const level = room * 0.6;
  const turn = centre - width * 0.04;
  const n = (value: number) => value.toFixed(1);
  return [
    `M${n(centre)} 0`,
    `C${n(centre + width * 0.11)} 0 ${n(centre + width * 0.1)} ${n(level)} ${n(turn)} ${n(level)}`,
    `C${n(turn - (turn - end.x) * 0.6)} ${n(level)} ${n(end.x)} ${n(level)} ${n(end.x)} ${n(Math.min(end.y, level + 120))}`,
    `L${n(end.x)} ${n(end.y)}`,
  ].join("");
}

/**
 * The projects' curve ends at the centre too. From there this one swings right, passes behind
 * the research card, comes out below it, runs left under the heading and turns down into the
 * next section to rest beside its heading. `height` is the research section's own.
 */
export function threadFor({ width, height, end }: Omit<Layout, "room">): string {
  const n = (value: number) => value.toFixed(1);
  const low = height * 0.83;
  return [
    `M${n(width / 2)} 0`,
    `C${n(width * 0.64)} 0 ${n(width * 0.76)} ${n(height * 0.18)} ${n(width * 0.76)} ${n(height * 0.44)}`,
    `C${n(width * 0.76)} ${n(height * 0.74)} ${n(width * 0.62)} ${n(low)} ${n(width * 0.42)} ${n(low)}`,
    `C${n(width * 0.2)} ${n(low)} ${n(end.x)} ${n(height * 0.86)} ${n(end.x)} ${n(height * 1.02)}`,
    `L${n(end.x)} ${n(end.y)}`,
  ].join("");
}

/**
 * A few small shapes from the hero, scattered loosely over the open room and kept clear of
 * the line's route. x is a share of the width, y a share of the room's height.
 */
const SCATTER = [
  { kind: "plus", x: 0.07, y: 0.2 },
  { kind: "ring", x: 0.16, y: 0.38 },
  { kind: "dot", x: 0.23, y: 0.12 },
  { kind: "sparkle", x: 0.3, y: 0.3 },
  { kind: "dot", x: 0.37, y: 0.4 },
  { kind: "plus", x: 0.42, y: 0.1 },
  { kind: "ring", x: 0.71, y: 0.5 },
  { kind: "dot", x: 0.79, y: 0.2 },
  { kind: "plus", x: 0.86, y: 0.62 },
  { kind: "sparkle", x: 0.94, y: 0.28 },
] as const;

type PieceKind = (typeof SCATTER)[number]["kind"];

function Piece({ kind, x, y }: Readonly<{ kind: PieceKind; x: number; y: number }>) {
  const at = `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
  switch (kind) {
    case "plus":
      return (
        <path
          d="M-5 0H5M0 -5V5"
          transform={at}
          className="stroke-steel"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      );
    case "ring":
      return (
        <circle r="5" transform={at} fill="none" className="stroke-accent-bar" strokeWidth="1.4" />
      );
    case "dot":
      return <circle r="2.4" transform={at} className="fill-accent-bar" />;
    case "sparkle":
      return (
        <path
          d="M0 -8Q1 -1 8 0Q1 1 0 8Q-1 1 -8 0Q-1 -1 0 -8Z"
          transform={at}
          className="fill-accent-bar"
        />
      );
  }
}

type ScrollPathProps = Readonly<{
  course?: "settle" | "thread";
  room?: number;
  anchor: string;
}>;

/** How much of the line to show: none as the room enters the screen, all once the end is well up. */
export function progressFor(top: number, endY: number, viewport: number): number {
  const span = endY + viewport * 0.4;
  return Math.min(1, Math.max(0, (viewport - top) / span));
}

/**
 * Carries the hero's curve down into the section below as the visitor scrolls: the line
 * grows with the scroll, a small light leads it, and it settles on the section heading.
 * Decorative only. `room` is the height of the open space at the top of the section, and
 * `anchor` the element the line rests beside. The `thread` course has no open room of its
 * own: it runs through a whole section and on into the next.
 */
export function ScrollPath({ course = "settle", room = 0, anchor }: ScrollPathProps) {
  const tone = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const lineRef = useRef<SVGPathElement>(null);
  const tipRef = useRef<SVGCircleElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const still = usePrefersReducedMotion();

  useEffect(() => {
    const svg = svgRef.current;
    const target = document.getElementById(anchor);
    if (!svg || !target) return;
    const measure = () => {
      const box = svg.getBoundingClientRect();
      const spot = target.getBoundingClientRect();
      setLayout({
        width: box.width,
        height: box.height,
        room,
        end: {
          x: Math.max(8, spot.left - box.left - 18),
          y: spot.top - box.top + spot.height / 2,
        },
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [anchor, room]);

  useEffect(() => {
    const svg = svgRef.current;
    const line = lineRef.current;
    const tip = tipRef.current;
    if (!svg || !line || !tip || !layout) return;
    const length = line.getTotalLength();
    line.style.strokeDasharray = `${String(length)} ${String(length)}`;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const shown = still
        ? 1
        : progressFor(svg.getBoundingClientRect().top, layout.end.y, window.innerHeight);
      line.style.strokeDashoffset = String(length * (1 - shown));
      const point = line.getPointAtLength(length * shown);
      tip.setAttribute("cx", String(point.x));
      tip.setAttribute("cy", String(point.y));
      tip.style.opacity = shown > 0.01 ? "1" : "0";
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [layout, still]);

  return (
    <svg
      ref={svgRef}
      className="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible md:block"
      aria-hidden="true"
    >
      {layout && (
        <>
          <defs>
            {/* Starts in the hero line's own tone and deepens towards the heading. */}
            <linearGradient
              id={tone}
              gradientUnits="userSpaceOnUse"
              x1={layout.width / 2}
              y1="0"
              x2={layout.end.x}
              y2={layout.end.y}
            >
              <stop
                offset="0"
                className={
                  course === "thread"
                    ? "[stop-color:var(--color-steel)]"
                    : "[stop-color:var(--color-edge)]"
                }
              />
              <stop offset="1" className="[stop-color:var(--color-accent-bar)]" />
            </linearGradient>
          </defs>
          {course === "settle" && (
            <g className="opacity-60">
              {SCATTER.map((piece) => (
                <Piece
                  key={`${String(piece.x)}-${String(piece.y)}`}
                  kind={piece.kind}
                  x={piece.x * layout.width}
                  y={piece.y * layout.room}
                />
              ))}
            </g>
          )}
          <path
            ref={lineRef}
            d={course === "thread" ? threadFor(layout) : pathFor(layout)}
            fill="none"
            stroke={`url(#${tone})`}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle ref={tipRef} r="4.5" className="fill-accent-bar opacity-0" />
        </>
      )}
    </svg>
  );
}
