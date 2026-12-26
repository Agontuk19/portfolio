"use client";

import Image from "next/image";
import Link from "next/link";
import { DotGrid } from "@/components/decor";
import { ArrowIcon } from "@/components/icons";
import type { ProjectSummary } from "./data";
import { OpenBadge } from "./open-badge";
import { PointerLight } from "@/components/pointer-light";
import { useLean } from "@/lib/use-lean";

/** Stands in for a missing cover, keeping every card the same shape. */
export function CoverPlaceholder() {
  return (
    <svg
      viewBox="0 0 318 150"
      className="bg-navy-glow block aspect-[318/150] w-full"
      aria-hidden="true"
    >
      <circle cx="250" cy="120" r="80" className="fill-navy-shade" />
      <DotGrid x={30} y={30} columns={6} rows={4} />
    </svg>
  );
}

/** One project on the projects page. With a mouse, the cover shifts a little under it. */
export function ProjectCard({
  project,
  eager = false,
}: Readonly<{ project: ProjectSummary; eager?: boolean }>) {
  const { stage, follow, leave } = useLean<HTMLDivElement>();
  const cover = project.cover;
  return (
    <article
      onPointerMove={follow}
      onPointerLeave={leave}
      className="bg-navy-raised group relative flex h-full flex-col overflow-hidden rounded-[18px] transition-[translate,box-shadow] duration-300 ease-out hover:shadow-[0_24px_48px_-24px_rgb(0_0_0/0.55)] motion-safe:hover:-translate-y-1.5"
    >
      <div ref={stage} className="group/stage relative [--px:0.5] [--py:0.5]">
        <div className="overflow-hidden">
          <div className="transition-transform duration-300 ease-out motion-safe:group-data-near/stage:transform-[translate(calc((0.5-var(--px))*14px),calc((0.5-var(--py))*10px))_scale(1.05)]">
            {cover ? (
              <Image
                src={cover.url}
                alt={cover.alt_text}
                width={cover.width}
                height={cover.height}
                unoptimized
                loading={eager ? "eager" : "lazy"}
                className="aspect-[318/150] w-full object-cover"
              />
            ) : (
              <CoverPlaceholder />
            )}
          </div>
          <PointerLight />
        </div>
        <OpenBadge />
      </div>
      <div className="flex flex-1 flex-col px-6 pt-5 pb-5">
        <h2 className="line-clamp-3 text-[1.4375rem] leading-[1.2] font-bold text-balance text-white">
          {/* The whole card is the link's target area. */}
          <Link
            href={`/projects/${project.slug}`}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {project.title}
          </Link>
        </h2>
        {/* Every card is as tall as the tallest, so one long summary must not stretch them all. */}
        <p className="text-fog mt-2 line-clamp-7 text-[1.0625rem] leading-[1.45] text-pretty">
          {project.summary}
        </p>
        <div className="mt-auto flex items-center justify-between gap-4 pt-5">
          <span className="text-mist font-medium">{project.area}</span>
          <span
            className="border-rule group-hover:border-sand group-hover:bg-sand group-hover:text-ink group-focus-within:border-sand group-focus-within:bg-sand group-focus-within:text-ink grid size-10 shrink-0 place-items-center rounded-full border text-white transition-colors duration-300"
            aria-hidden="true"
          >
            <ArrowIcon className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
}
