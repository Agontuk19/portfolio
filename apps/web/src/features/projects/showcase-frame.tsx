"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { OpenBadge } from "./open-badge";
import { PointerLight } from "@/components/pointer-light";
import { useLean } from "@/lib/use-lean";

type ShowcaseFrameProps = Readonly<{
  href: string;
  picture: ReactNode;
  mirrored: boolean;
  children: ReactNode;
}>;

/**
 * One project's picture and story. With a mouse, the picture leans towards the pointer, its
 * outline drifts the other way, and a light and a small badge follow. Touch, keyboard and
 * reduced motion get the same content, still.
 */
export function ShowcaseFrame({ href, picture, mirrored, children }: ShowcaseFrameProps) {
  const { stage, follow, leave } = useLean<HTMLDivElement>();

  return (
    <article
      onPointerMove={follow}
      onPointerLeave={leave}
      className="group relative grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-center lg:gap-14"
    >
      <div
        className={cn(
          "drift-in lg:col-span-7",
          mirrored
            ? "[--shift:12px] lg:[--shift:56px] lg:order-2"
            : "[--shift:-12px] lg:[--shift:-56px]",
        )}
      >
        <div
          ref={stage}
          className={cn(
            "group/stage relative [--px:0.5] [--py:0.5] [perspective:1100px]",
            mirrored ? "[--off:12px]" : "[--off:-12px]",
          )}
        >
          <div
            className="border-rule group-data-near/stage:border-steel absolute inset-0 translate-x-(--off) translate-y-3 rounded-3xl border transition-[transform,translate,border-color] duration-300 ease-out motion-safe:group-data-near/stage:transform-[translate(calc((0.5-var(--px))*22px),calc((0.5-var(--py))*22px))]"
            aria-hidden="true"
          />
          <div className="bg-navy-raised ring-line relative overflow-hidden rounded-3xl ring-1 transition-transform duration-300 ease-out motion-safe:group-data-near/stage:transform-[rotateX(calc((0.5-var(--py))*7deg))_rotateY(calc((var(--px)-0.5)*9deg))]">
            {picture}
            <PointerLight />
          </div>
          <OpenBadge />
          {/* The title's link cannot reach here: the slide-in makes each column its own box.
              This repeats it for the mouse only. */}
          <Link href={href} className="absolute inset-0" tabIndex={-1} aria-hidden="true" />
        </div>
      </div>
      <div
        className={cn(
          "drift-in lg:col-span-5",
          mirrored ? "[--shift:-12px] lg:[--shift:-32px]" : "[--shift:12px] lg:[--shift:32px]",
        )}
      >
        {children}
      </div>
    </article>
  );
}
