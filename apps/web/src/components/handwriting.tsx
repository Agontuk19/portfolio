import { useId } from "react";
import { cn } from "@/lib/utils";
import { PEN_STROKES, SIGNATURE_BOX, SIGNATURE_OUTLINE } from "./signature-path";

// How much ink behind the pen is still wet, in the units of the box.
const WET = 90;

const line = {
  fill: "none",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  pathLength: 1,
} as const;

/**
 * The signature being written: a point of light moves the way the owner's hand does and leaves
 * the ink behind. Afterwards a gleam keeps running through it for as long as it is shown.
 * Styles alone move it, so it starts before any script has arrived.
 */
export function Handwriting({ className }: Readonly<{ className?: string }>) {
  const id = useId();
  const [ink, written] = [`${id}ink`, `${id}written`];
  return (
    <svg
      viewBox={SIGNATURE_BOX}
      className={cn("overflow-visible", className)}
      aria-hidden="true"
      data-handwriting=""
    >
      <defs>
        <clipPath id={ink}>
          <path d={SIGNATURE_OUTLINE} />
        </clipPath>
        <mask id={written} maskUnits="userSpaceOnUse" x="-10" y="-10" width="640" height="196">
          {PEN_STROKES.map(({ path, width, startsAt, lasts }) => (
            <path
              key={startsAt}
              {...line}
              d={path}
              stroke="#fff"
              strokeWidth={width}
              strokeDasharray="1 2"
              className="pen-writes"
              style={{
                animationDelay: `${String(startsAt)}ms`,
                animationDuration: `${String(lasts)}ms`,
              }}
            />
          ))}
          {/* Once written, the outline counts, down to the last corner. */}
          <rect x="-10" y="-10" width="640" height="196" fill="#fff" className="pen-rests" />
        </mask>
      </defs>
      <path d={SIGNATURE_OUTLINE} fill="currentColor" mask={`url(#${written})`} />
      <g clipPath={`url(#${ink})`} className="stroke-(--light)">
        {PEN_STROKES.map(({ path, length, width, startsAt, lasts }) => {
          const wet = Math.min(1, WET / length);
          return (
            <path
              key={startsAt}
              {...line}
              d={path}
              strokeWidth={width}
              strokeDasharray={`${wet.toFixed(3)} 3`}
              className="pen-wets"
              style={
                {
                  "--wet": wet.toFixed(3),
                  "--starts": `${String(startsAt)}ms`,
                  "--lasts": `${String(lasts)}ms`,
                } as React.CSSProperties
              }
            />
          );
        })}
      </g>
      <g className="stroke-(--light)">
        {PEN_STROKES.flatMap(({ path, startsAt, lasts }) =>
          [
            { size: 30, opacity: 0.12 },
            { size: 17, opacity: 0.25 },
            { size: 7, opacity: 1 },
          ].map(({ size, opacity }) => (
            <path
              key={`${String(startsAt)}-${String(size)}`}
              {...line}
              d={path}
              strokeWidth={size}
              strokeOpacity={opacity}
              strokeDasharray="0.0001 3"
              className="pen-shines"
              style={{
                animationDelay: `${String(startsAt)}ms`,
                animationDuration: `${String(lasts)}ms`,
              }}
            />
          )),
        )}
      </g>
    </svg>
  );
}

/** Stands in for a page of the dashboard. It appears only when the wait is long enough to notice. */
export function Loading({
  tone,
  className,
}: Readonly<{ tone: "navy" | "cream"; className?: string }>) {
  return (
    <div
      role="status"
      className={cn(
        "animate-late grid place-items-center",
        tone === "navy"
          ? "bg-navy text-cream [--light:var(--color-sand)]"
          : "bg-cream text-navy [--light:var(--color-accent-bar)]",
        className,
      )}
    >
      <span className="sr-only">Loading</span>
      <Handwriting className="w-[min(70%,480px)]" />
    </div>
  );
}
