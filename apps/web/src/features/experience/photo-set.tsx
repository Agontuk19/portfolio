"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { ExperienceEvent } from "./data";

type Photos = ExperienceEvent["photos"];

/** One large photo, and the others below it: choosing one brings it up. */
export function PhotoSet({ photos }: Readonly<{ photos: Photos }>) {
  const [shown, setShown] = useState(0);
  return (
    <div>
      <div className="bg-navy relative aspect-[3/2] overflow-hidden rounded-2xl">
        {photos.map((photo, index) => (
          <Image
            key={photo.id}
            src={photo.url}
            alt={photo.alt_text}
            aria-hidden={index !== shown}
            width={photo.width}
            height={photo.height}
            unoptimized
            className={cn(
              "absolute inset-0 size-full object-cover transition-[opacity,scale] duration-700 ease-(--ease-out-soft)",
              index === shown ? "scale-100 opacity-100" : "scale-[1.04] opacity-0",
            )}
          />
        ))}
      </div>
      {photos.length > 1 && (
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <button
                type="button"
                aria-pressed={index === shown}
                aria-label={`Show photo: ${photo.alt_text}`}
                onClick={() => {
                  setShown(index);
                }}
                className="group/thumb outline-offset-2 aria-pressed:outline-steel relative block aspect-[3/2] w-full cursor-pointer overflow-hidden rounded-xl aria-pressed:outline-2"
              >
                <Image
                  src={photo.url}
                  alt=""
                  width={photo.width}
                  height={photo.height}
                  unoptimized
                  className="size-full object-cover transition-transform duration-500 group-hover/thumb:scale-105"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
