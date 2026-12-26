"use client";

import { useRef, type ReactNode } from "react";

/** The rest of the menu on phones and tablets, where the bar has room for the sections only. */
export function DeskMore({ children }: Readonly<{ children: ReactNode }>) {
  const menu = useRef<HTMLDivElement>(null);
  return (
    <>
      <button
        type="button"
        popoverTarget="desk-more"
        className="text-slate hover:text-ink min-h-11 px-1 font-semibold whitespace-nowrap transition-colors duration-300"
      >
        More
      </button>
      <div
        ref={menu}
        id="desk-more"
        popover="auto"
        // A chosen page opens inside the same layout, so nothing else would close this.
        onClick={() => {
          menu.current?.hidePopover();
        }}
        className="bg-navy text-mist open:animate-rise absolute inset-auto top-[4.5rem] right-5 m-0 w-48 gap-1 rounded-[22px] px-5 py-3 text-lg open:grid md:right-10 [&_a]:px-0 [&_a]:text-lg"
      >
        {children}
      </div>
    </>
  );
}
