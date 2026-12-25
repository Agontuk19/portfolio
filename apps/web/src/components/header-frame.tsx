"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * At the top of a page the header has no background of its own, so the page's navy shows
 * through it. Once the visitor scrolls, it becomes a floating bar that stays readable over
 * any section.
 */
export function HeaderFrame({ children }: Readonly<{ children: ReactNode }>) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 24);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
    };
  }, []);

  return (
    <header
      data-scrolled={scrolled || undefined}
      className="group/header sticky top-0 z-40 h-(--header-h) text-white"
    >
      <div
        className={cn(
          "mx-auto h-full max-w-[1440px] transition-[max-width,padding] duration-500 ease-(--ease-out-soft)",
          scrolled && "max-w-[1180px] px-3 pt-2.5 lg:pt-3",
        )}
      >
        <div
          className={cn(
            "relative isolate flex h-full items-center gap-4 rounded-full lg:gap-6 border border-transparent px-5 transition-[background-color,border-color,box-shadow,height] duration-500 ease-(--ease-out-soft) lg:px-[50px]",
            scrolled &&
              "bg-navy/80 border-line h-[calc(var(--header-h)-1.25rem)] shadow-[0_18px_40px_-18px_rgb(0_0_0/0.55)] backdrop-blur-md lg:h-[calc(var(--header-h)-1.75rem)] lg:px-7",
          )}
        >
          {children}
        </div>
      </div>
    </header>
  );
}
