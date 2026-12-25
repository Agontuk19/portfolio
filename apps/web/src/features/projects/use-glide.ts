"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * Moves things marked `data-glide` from where they were to where a change puts them, and
 * fades in new ones. Call the returned function just before the change; without it, or with
 * reduced motion, the change is instant.
 */
export function useGlide(container: RefObject<HTMLElement | null>, change: unknown) {
  const before = useRef<Map<string, DOMRect> | null>(null);

  useLayoutEffect(() => {
    const old = before.current;
    before.current = null;
    if (!old) return;
    for (const el of container.current?.querySelectorAll<HTMLElement>("[data-glide]") ?? []) {
      const from = old.get(el.dataset.glide ?? "");
      const to = el.getBoundingClientRect();
      if (!from) {
        el.animate(
          [
            { opacity: 0, transform: "scale(0.94)" },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: 420,
            easing: EASE,
          },
        );
        continue;
      }
      const start = {
        translate: `${String(from.left - to.left)}px ${String(from.top - to.top)}px`,
      };
      el.animate(
        el.dataset.glideSize === undefined
          ? [start, { translate: "0px 0px" }]
          : [
              { ...start, width: `${String(from.width)}px` },
              { translate: "0px 0px", width: `${String(to.width)}px` },
            ],
        { duration: 520, easing: EASE },
      );
    }
  }, [container, change]);

  return () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    before.current = new Map(
      [...(container.current?.querySelectorAll<HTMLElement>("[data-glide]") ?? [])].map((el) => [
        el.dataset.glide ?? "",
        el.getBoundingClientRect(),
      ]),
    );
  };
}
