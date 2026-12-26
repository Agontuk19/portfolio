"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Shows a part of the site smaller, laid out as if it had more room. `className` sets the
 * size as `[--scale:0.5]`, also per screen size. CSS `zoom` would be shorter, but Safari
 * leaves lengths in rem at full size, which pushed parts of the page out of the preview.
 */
export function Scaled({
  className,
  children,
}: Readonly<{ className: string; children: ReactNode }>) {
  const frame = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const inner = page.current;
    if (!inner) return;
    // A transform does not change the room something takes, so the frame is given its height.
    const observer = new ResizeObserver(() => {
      if (frame.current) {
        frame.current.style.height = `${String(inner.getBoundingClientRect().height)}px`;
      }
    });
    observer.observe(inner);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={frame} className={cn("overflow-hidden", className)}>
      <div
        ref={page}
        className="w-[calc(100%/var(--scale,1))] origin-top-left [transform:scale(var(--scale,1))]"
      >
        {children}
      </div>
    </div>
  );
}
