"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Shows one thing on the home page and another everywhere else, for parts of the shared layout. */
export function HomeOnly({
  children,
  elsewhere,
}: Readonly<{ children: ReactNode; elsewhere: ReactNode }>) {
  return usePathname() === "/" ? children : elsewhere;
}
