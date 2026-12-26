"use client";

import Image from "next/image";
import { Fragment, useId, useState, type ReactNode } from "react";
import { DotGrid } from "@/components/decor";
import { cn } from "@/lib/utils";
import type { ExperienceEvent } from "./data";
import { PhotoSet } from "./photo-set";

type Tile = Readonly<{
  title: string;
  /** What it was and when, in a few words. */
  note: string;
  photos: ExperienceEvent["photos"];
  /** Shown once the tile is opened. */
  details: ReactNode;
}>;

/**
 * A row of small tiles, or a short list on a phone. Opening one shows its details right below
 * its row, and the tiles after it move up to fill the row.
 */
export function EventTiles({ tiles }: Readonly<{ tiles: readonly Tile[] }>) {
  const [open, setOpen] = useState<number | null>(null);
  const id = useId();
  // Without any photos the tiles are plain text. With some, the others get a ground as well,
  // so that every row stays level.
  const hasPhotos = tiles.some(({ photos }) => photos.length > 0);
  return (
    <div className="grid grid-flow-row-dense grid-cols-1 gap-x-4 gap-y-2 md:grid-cols-4 md:gap-y-4">
      {tiles.map((tile, index) => {
        const isOpen = open === index;
        const [cover] = tile.photos;
        return (
          <Fragment key={index}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={isOpen ? `${id}-${String(index)}` : undefined}
              onClick={() => {
                setOpen(isOpen ? null : index);
              }}
              className={cn(
                "group/tile flex cursor-pointer items-center gap-4 rounded-2xl p-1.5 text-left transition-colors duration-300 md:flex-col md:items-stretch md:gap-0",
                isOpen ? "bg-fog/60" : "hover:bg-cream",
              )}
            >
              {hasPhotos && (
                <span className="bg-navy block aspect-[3/2] w-[92px] shrink-0 overflow-hidden rounded-[11px] md:w-full">
                  {cover ? (
                    <Image
                      src={cover.url}
                      alt=""
                      width={cover.width}
                      height={cover.height}
                      unoptimized
                      className="size-full object-cover transition-transform duration-500 ease-(--ease-out-soft) group-hover/tile:scale-[1.04]"
                    />
                  ) : (
                    <svg viewBox="0 0 150 100" className="size-full" aria-hidden="true">
                      <circle cx="122" cy="88" r="52" className="fill-navy-glow" />
                      <DotGrid x={18} y={20} columns={4} rows={3} />
                    </svg>
                  )}
                </span>
              )}
              <span className="flex min-w-0 grow items-start gap-2 md:px-1.5 md:pt-3 md:pb-1.5">
                <span className="grow">
                  <span className="text-ink line-clamp-4 text-base leading-tight font-semibold text-balance">
                    {tile.title}
                  </span>
                  <span className="text-slate mt-1 block text-[0.9375rem] leading-snug">
                    {tile.note}
                  </span>
                </span>
                <svg
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  className={cn(
                    "text-steel mt-0.5 mr-1 size-4 shrink-0 transition-transform duration-300 md:mr-0",
                    isOpen && "rotate-45",
                  )}
                >
                  <path
                    d="M8 3v10M3 8h10"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </button>
            {isOpen && (
              <div
                id={`${id}-${String(index)}`}
                className={cn(
                  "animate-rise col-span-full mb-2 grid grid-cols-1 gap-5 px-1.5 [animation-duration:0.4s] md:mb-0 md:gap-8",
                  tile.photos.length > 1 &&
                    "md:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] md:items-start",
                )}
              >
                {tile.photos.length > 1 && <PhotoSet photos={tile.photos} />}
                {tile.details}
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
