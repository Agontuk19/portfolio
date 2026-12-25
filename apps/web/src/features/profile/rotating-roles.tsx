"use client";

import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/motion/reduced-motion";

const INTERVAL_MS = 3200;
const FRAME_MS = 45;
// How long each letter keeps changing before it settles, and the extra wait per letter.
const SETTLE_FRAMES = 4;
const STAGGER_FRAMES = 1;
const GLYPHS = "01<>/{}[]_+=*#";

/** Frames since the role changed, or null once every letter has settled. */
type Decoding = number | null;

function lettersOf(role: string): string[] {
  // A plain space collapses inside inline blocks; a no-break space keeps its width.
  return Array.from(role.replaceAll(" ", "\u00a0"));
}

function glyphFor(position: number, frame: number): string {
  return GLYPHS.charAt((position * 7 + frame * 3) % GLYPHS.length);
}

/**
 * Shows the owner's roles one after another. Each new role decodes from left to right: its
 * letters pass through a few code-like glyphs before they settle. Every letter keeps its own
 * width throughout, so nothing around the line moves. Screen readers get the whole list
 * once, and visitors who ask for reduced motion see it as a still line.
 */
export function RotatingRoles({ roles }: Readonly<{ roles: readonly string[] }>) {
  const [index, setIndex] = useState(0);
  const [frame, setFrame] = useState<Decoding>(null);
  const still = usePrefersReducedMotion();

  useEffect(() => {
    if (still || roles.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % roles.length);
      setFrame(0);
    }, INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [still, roles.length]);

  const letters = lettersOf(roles[index] ?? "");
  const lastFrame = SETTLE_FRAMES + letters.length * STAGGER_FRAMES;

  useEffect(() => {
    if (frame === null) return;
    const timer = window.setTimeout(() => {
      setFrame(frame >= lastFrame ? null : frame + 1);
    }, FRAME_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [frame, lastFrame]);

  if (roles.length === 0) return null;
  return (
    <p className="text-sand flex items-center gap-3.5 text-[1.375rem] leading-tight font-semibold tracking-[-0.015em] sm:text-2xl md:text-[1.75rem] lg:text-[1.625rem] xl:text-[1.875rem]">
      <svg viewBox="0 0 20 20" className="animate-glint size-[0.6em] shrink-0" aria-hidden="true">
        <path
          d="M10 0Q11.2 8.8 20 10Q11.2 11.2 10 20Q8.8 11.2 0 10Q8.8 8.8 10 0Z"
          fill="currentColor"
        />
      </svg>
      <span className="sr-only">{roles.join(", ")}</span>
      {still ? (
        <span aria-hidden="true">{roles.join(" / ")}</span>
      ) : (
        // Every role sits in the same grid cell, so the line keeps the width of the longest.
        // Tablets centre the line instead, so there it takes the width of the role shown.
        <span aria-hidden="true" className="inline-grid items-center">
          {roles.map((role, i) =>
            i === index ? null : (
              <span key={role} className="invisible [grid-area:1/1] md:max-lg:hidden">
                {role}
              </span>
            ),
          )}
          <span data-role={roles[index]} className="flex items-center [grid-area:1/1]">
            {letters.map((letter, position) => {
              const settled = frame === null || frame >= SETTLE_FRAMES + position * STAGGER_FRAMES;
              return (
                <span
                  key={`${String(index)}-${String(position)}`}
                  className="relative inline-block"
                >
                  <span className={settled ? undefined : "invisible"}>{letter}</span>
                  {!settled && letter !== "\u00a0" && (
                    <span className="text-mist absolute inset-0 text-center font-normal">
                      {glyphFor(position, frame)}
                    </span>
                  )}
                </span>
              );
            })}
            {/* A cursor that rests after the role, like a prompt waiting for the next one. */}
            <span className="bg-sand animate-caret ml-1.5 inline-block h-[0.95em] w-[0.09em] rounded-full" />
          </span>
        </span>
      )}
    </p>
  );
}
