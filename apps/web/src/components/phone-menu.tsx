"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The menu on a phone: a panel as wide as the header. It is a native disclosure, so it opens
 * without JavaScript. With it, Escape or a tap outside closes the menu.
 */
export function PhoneMenu({ children }: Readonly<{ children: ReactNode }>) {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: Event) => {
      const element = menu.current;
      if (!element?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        element.querySelector("summary")?.focus();
      } else {
        if (event.target instanceof Node && element.contains(event.target)) return;
        // The tap only closes the menu. It does not also press what lies under the shade.
        event.preventDefault();
        event.stopPropagation();
      }
      element.open = false;
    };
    document.addEventListener("click", close, { capture: true });
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close, { capture: true });
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={menu} data-phone-menu className="group/menu ml-auto md:hidden">
      <summary className="border-mist group-open/menu:bg-sand group-open/menu:text-ink group-open/menu:border-sand flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-full border-[1.5px] pr-4 pl-5 font-semibold transition-colors duration-300 [&::-webkit-details-marker]:hidden">
        <span className="group-open/menu:hidden">Menu</span>
        <span className="hidden group-open/menu:inline">Close</span>
        {/* Two lines that cross when the menu opens. */}
        <span className="relative block size-4" aria-hidden="true">
          <span className="absolute inset-x-0 top-[4px] h-[2px] rounded-full bg-current transition-transform duration-300 ease-(--ease-out-soft) group-open/menu:translate-y-[3px] group-open/menu:rotate-45" />
          <span className="absolute inset-x-0 top-[10px] h-[2px] rounded-full bg-current transition-transform duration-300 ease-(--ease-out-soft) group-open/menu:-translate-y-[3px] group-open/menu:-rotate-45" />
        </span>
      </summary>
      {/* The shadow is also the shade over the page. */}
      <div className="bg-navy-raised border-line animate-unfold absolute inset-x-3 top-[calc(100%+0.5rem)] -z-10 max-h-[calc(100dvh-6.5rem)] overflow-y-auto overscroll-contain rounded-[26px] border shadow-[0_0_0_100vmax_rgb(10_14_22/0.62)] group-data-scrolled/header:inset-x-0">
        {children}
      </div>
    </details>
  );
}
