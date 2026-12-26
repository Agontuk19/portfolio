"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Lets the `tilt` element inside it lean towards the mouse, with a soft light where the mouse
 * is. It listens around the whole card, because a link that covers the card would keep the
 * mouse from the element itself. Touch screens and reduced motion get the content as it is.
 */
export function Tilt({
  className,
  children,
}: Readonly<{ className?: string; children: ReactNode }>) {
  const ref = useRef<HTMLDivElement>(null);
  const follow = (event: PointerEvent) => {
    const card = ref.current;
    if (!card || event.pointerType !== "mouse") return;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--tx", ((event.clientX - box.left) / box.width).toFixed(3));
    card.style.setProperty("--ty", ((event.clientY - box.top) / box.height).toFixed(3));
  };
  const rest = () => {
    ref.current?.style.removeProperty("--tx");
    ref.current?.style.removeProperty("--ty");
  };
  return (
    <div
      ref={ref}
      onPointerMove={follow}
      onPointerLeave={rest}
      className={cn("tilt-area", className)}
    >
      {children}
    </div>
  );
}
