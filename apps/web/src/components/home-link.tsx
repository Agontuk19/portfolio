"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Leads to the home page, and on the home page itself back to its top. */
export function HomeLink({
  children,
  className,
}: Readonly<{ children: ReactNode; className?: string }>) {
  const pathname = usePathname();
  return (
    <Link
      href="/"
      className={className}
      // Not called when the visitor opens the link in a new tab.
      onNavigate={(event) => {
        if (pathname !== "/") return;
        // Already here, so glide up like the other in-page links instead of navigating.
        event.preventDefault();
        if (window.location.hash) window.history.pushState(null, "", "/");
        window.scrollTo({ top: 0 });
        // When the page shifts during the glide, the browser moves its end by as much. Finish the
        // rest, but leave a visitor who stopped further down where they are.
        window.addEventListener(
          "scrollend",
          () => {
            if (window.scrollY < 100) window.scrollTo({ top: 0, behavior: "instant" });
          },
          { once: true },
        );
      }}
    >
      {children}
    </Link>
  );
}
