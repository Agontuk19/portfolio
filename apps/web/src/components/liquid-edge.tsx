"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { animate, hill, smooth, Spring, swell } from "./liquid";

const STEP = 24;
// Longer than any screen, so that the first paint has the curve before it can be measured.
const LONGEST = 2400;

type LiquidEdgeProps = Readonly<{
  /** Which side of the filled ground is alive. */
  side: "right" | "top";
  /** Its resting depth and how far it leans towards something, in pixels. */
  rest: number;
  reach: number;
  /** Shows a small light where it leans. */
  pearl?: boolean;
  className?: string;
}>;

function outline(
  props: Pick<LiquidEdgeProps, "side" | "rest" | "reach">,
  length: number,
  time: number,
  center: number,
  pull: number,
): string {
  const depth = props.rest * 2 + props.reach;
  const heights = Array.from({ length: Math.ceil(length / STEP) + 1 }, (_, index) => {
    const at = index * STEP;
    const height = props.rest + swell(at, time) + hill(at, center, 66) * props.reach * pull;
    return props.side === "right" ? height : depth - height;
  });
  const end = (heights.length - 1) * STEP;
  return props.side === "right"
    ? `M0 0${smooth(heights, STEP, true)}L0 ${String(end)}Z`
    : `M0 ${String(depth)}${smooth(heights, STEP, false)}L${String(end)} ${String(depth)}Z`;
}

/**
 * A curved edge that breathes and leans towards what the owner is using. It listens to the
 * nearest `data-liquid` ancestor, and leans to the `data-pull` element that is pointed at, or
 * has the focus, or is the current page. Decorative: every element also shows its own state.
 */
export function LiquidEdge({ side, rest, reach, pearl = false, className }: LiquidEdgeProps) {
  const svg = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);
  const light = useRef<SVGCircleElement>(null);
  const depth = rest * 2 + reach;

  useEffect(() => {
    const root = svg.current;
    const scope = root?.closest<HTMLElement>("[data-liquid]");
    if (!root || !scope) return;
    let pointed: Element | null = null;
    let focused: Element | null = null;
    const center = new Spring(-200, 120, 17);
    const pull = new Spring(0, 90, 13);
    let isPlaced = false;

    const { redraw, stop } = animate((time, step) => {
      const target =
        [pointed, focused].find((element) => element?.isConnected) ??
        scope.querySelector("[data-pull][aria-current=page]");
      const box = root.getBoundingClientRect();
      const length = side === "right" ? box.height : box.width;
      if (length === 0) return;
      if (target) {
        const to = target.getBoundingClientRect();
        const goal =
          side === "right" ? to.top + to.height / 2 - box.top : to.left + to.width / 2 - box.left;
        // The first time, it grows in place instead of travelling there.
        if (!isPlaced) center.value = goal;
        isPlaced = true;
        center.step(goal, step);
      }
      pull.step(target ? 1 : 0, step);
      const shape = { side, rest, reach };
      path.current?.setAttribute("d", outline(shape, length, time, center.value, pull.value));
      if (light.current) {
        const tip = rest + swell(center.value, time) + reach * pull.value - 13;
        light.current.setAttribute("cx", String(side === "right" ? tip : center.value));
        light.current.setAttribute("cy", String(side === "right" ? center.value : depth - tip));
        light.current.setAttribute("r", String(Math.max(0, 3.5 * pull.value)));
      }
    });

    const find = (event: Event) =>
      event.target instanceof Element ? event.target.closest("[data-pull]") : null;
    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointed = find(event);
      redraw();
    };
    const onPointerLeave = () => {
      pointed = null;
      redraw();
    };
    const onFocusIn = (event: FocusEvent) => {
      focused = find(event);
      redraw();
    };
    const onFocusOut = () => {
      focused = null;
      redraw();
    };
    scope.addEventListener("pointerover", onPointerOver);
    scope.addEventListener("pointerleave", onPointerLeave);
    scope.addEventListener("focusin", onFocusIn);
    scope.addEventListener("focusout", onFocusOut);
    window.addEventListener("resize", redraw);
    return () => {
      stop();
      scope.removeEventListener("pointerover", onPointerOver);
      scope.removeEventListener("pointerleave", onPointerLeave);
      scope.removeEventListener("focusin", onFocusIn);
      scope.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("resize", redraw);
    };
  }, [side, rest, reach, depth]);

  return (
    <svg
      ref={svg}
      width={side === "right" ? depth : undefined}
      height={side === "top" ? depth : undefined}
      className={cn("pointer-events-none absolute block", className)}
      aria-hidden="true"
    >
      <path ref={path} d={outline({ side, rest, reach }, LONGEST, 0, -200, 0)} />
      {pearl && <circle ref={light} r="0" className="fill-sand" />}
    </svg>
  );
}
