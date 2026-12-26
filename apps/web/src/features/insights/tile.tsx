"use client";

import type { ReactNode } from "react";
import { PointerLight } from "@/components/pointer-light";
import { useLean } from "@/lib/use-lean";
import { cn } from "@/lib/utils";

const GROUNDS = {
  navy: "bg-navy text-fog [--track:var(--color-chip)] [--bar:var(--color-sand)] [--strong:#fff]",
  fog: "bg-fog text-ink [--strong:var(--color-ink)]",
  paper:
    "bg-paper text-ink ring-edge ring-1 ring-inset [--track:var(--color-level-0)] [--bar:var(--color-steel)] [--strong:var(--color-ink)]",
  steel:
    "bg-steel text-white [--track:var(--color-rule)] [--bar:var(--color-sand)] [--strong:#fff]",
} as const;

/** One tile of the overview. With a mouse, a light follows. */
export function Tile({
  title,
  ground,
  order,
  className,
  children,
}: Readonly<{
  title: string;
  ground: keyof typeof GROUNDS;
  /** Its place in the entrance. */
  order: number;
  className?: string;
  children: ReactNode;
}>) {
  const { stage, follow, leave } = useLean<HTMLElement>();
  return (
    <section
      ref={stage}
      aria-label={title}
      onPointerMove={follow}
      onPointerLeave={leave}
      style={{ animationDelay: `${String(order * 60)}ms` }}
      className={cn(
        "group/stage animate-rise relative flex min-w-0 flex-col overflow-hidden rounded-3xl p-6 md:p-7",
        GROUNDS[ground],
        className,
      )}
    >
      <PointerLight tone={ground === "navy" || ground === "steel" ? "dark" : "light"} />
      {children}
    </section>
  );
}

export function TileTitle({ children }: Readonly<{ children: string }>) {
  return (
    <h2 className="relative wrap-break-word text-xl leading-tight font-bold tracking-[-0.01em] text-(--strong)">
      {children}
    </h2>
  );
}
