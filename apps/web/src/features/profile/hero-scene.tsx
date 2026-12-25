"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Gives the hero a little depth. Children read two CSS variables: --mx and --my follow the
 * pointer, from -1 to 1, and --sy is how far the hero has scrolled out of view, in pixels.
 * Nothing moves for visitors who ask for reduced motion, and touch screens only get --sy.
 */
export function HeroScene({
  className,
  children,
}: Readonly<{ className?: string; children: ReactNode }>) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scene = ref.current;
    if (!scene || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const finePointer = window.matchMedia("(pointer: fine)").matches;

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let frame = 0;

    const render = () => {
      // Eases towards the pointer, so the movement feels weighted rather than attached.
      current.x += (target.x - current.x) * 0.08;
      current.y += (target.y - current.y) * 0.08;
      scene.style.setProperty("--mx", current.x.toFixed(4));
      scene.style.setProperty("--my", current.y.toFixed(4));
      const settled =
        Math.abs(target.x - current.x) < 0.001 && Math.abs(target.y - current.y) < 0.001;
      frame = settled ? 0 : requestAnimationFrame(render);
    };
    const start = () => {
      if (frame === 0) frame = requestAnimationFrame(render);
    };

    const onPointerMove = (event: PointerEvent) => {
      const box = scene.getBoundingClientRect();
      target.x = ((event.clientX - box.left) / box.width) * 2 - 1;
      target.y = ((event.clientY - box.top) / box.height) * 2 - 1;
      start();
    };
    const onPointerLeave = () => {
      target.x = 0;
      target.y = 0;
      start();
    };
    const onScroll = () => {
      const scrolled = Math.min(Math.max(window.scrollY, 0), scene.offsetHeight);
      scene.style.setProperty("--sy", scrolled.toFixed(0));
    };

    if (finePointer) {
      scene.addEventListener("pointermove", onPointerMove);
      scene.addEventListener("pointerleave", onPointerLeave);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      cancelAnimationFrame(frame);
      scene.removeEventListener("pointermove", onPointerMove);
      scene.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
