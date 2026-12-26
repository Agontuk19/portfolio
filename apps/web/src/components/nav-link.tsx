"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Marks the link to the current section, for sight and for screen readers. */
export function NavLink({
  href,
  children,
  className,
}: Readonly<{ href: string; children: ReactNode; className?: string }>) {
  const pathname = usePathname();
  const current = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      onClick={(event) => {
        // The header stays between pages, so the phone menu would stay open over the next one.
        event.currentTarget.closest("details")?.removeAttribute("open");
      }}
      className={cn(
        // The underline grows from the centre on hover and stays on the current section.
        "relative py-3.5 text-[1.0625rem] text-white transition-colors duration-300 hover:text-sand",
        "after:bg-sand after:absolute after:inset-x-0 after:bottom-2 after:h-0.5 after:origin-center after:scale-x-0 after:rounded-full after:transition-transform after:duration-300 after:ease-(--ease-out-soft) hover:after:scale-x-100",
        current ? "font-semibold after:scale-x-100 after:bg-white" : "font-normal",
        className,
      )}
    >
      {children}
    </Link>
  );
}
