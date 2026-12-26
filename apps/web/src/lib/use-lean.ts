"use client";

import { useRef, type PointerEvent } from "react";

/** Where the pointer is over a box, from 0 to 1 on each axis, or null when it is outside. */
export function within(
  box: Readonly<{ left: number; top: number; width: number; height: number }>,
  x: number,
  y: number,
): Readonly<{ x: number; y: number }> | null {
  if (box.width === 0 || box.height === 0) return null;
  const at = { x: (x - box.left) / box.width, y: (y - box.top) / box.height };
  return at.x >= 0 && at.x <= 1 && at.y >= 0 && at.y <= 1 ? at : null;
}

/**
 * Tells a picture where the mouse is over it: `data-near` while it is, and its place as
 * `--px` and `--py`. The styles decide what to do with them. Touch is ignored.
 */
export function useLean<T extends HTMLElement>() {
  const stage = useRef<T>(null);
  const follow = (event: PointerEvent) => {
    const el = stage.current;
    if (!el || event.pointerType !== "mouse") return;
    const at = within(el.getBoundingClientRect(), event.clientX, event.clientY);
    el.toggleAttribute("data-near", at !== null);
    if (!at) return;
    el.style.setProperty("--px", at.x.toFixed(3));
    el.style.setProperty("--py", at.y.toFixed(3));
  };
  const leave = () => {
    stage.current?.removeAttribute("data-near");
  };
  return { stage, follow, leave };
}
