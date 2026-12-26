"use client";

import type { PointerEvent } from "react";
import { useLean } from "@/lib/use-lean";
import { cn } from "@/lib/utils";

const BLADE =
  "M0 -230C52 -168 120 -84 114 18C108 108 58 178 0 220C-58 178 -108 108 -114 18C-120 -84 -52 -168 0 -230Z";
const HALF = "M0 -230C52 -168 120 -84 114 18C108 108 58 178 0 220Z";
/** Pairs of side veins, from the foot of the leaf to its tip. */
const VEINS = [
  "M0 158Q46 138 78 92M0 158Q-46 138 -78 92",
  "M0 98Q58 76 100 24M0 98Q-58 76 -100 24",
  "M0 36Q58 12 100 -44M0 36Q-58 12 -100 -44",
  "M0 -28Q48 -52 80 -104M0 -28Q-48 -52 -80 -104",
  "M0 -92Q32 -114 52 -152M0 -92Q-32 -114 -52 -152",
].join("");
const SPOTS = [
  { x: 48, y: -66, r: 13 },
  { x: -50, y: 34, r: 16 },
  { x: 40, y: 94, r: 11 },
] as const;

type Look = Readonly<{ blade: string; half: string; vein: string; spot: string }>;

function Leaf({ transform, look }: Readonly<{ transform: string; look: Look }>) {
  return (
    <g transform={transform}>
      <path d={BLADE} className={look.blade} />
      <path d={HALF} className={look.half} />
      <path d={VEINS} fill="none" className={look.vein} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M0 -214V220" className={look.vein} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/** Two leaves and a bud, the part of the plant that is picked. */
function Sprig({ look, near = false }: Readonly<{ look: Look; near?: boolean }>) {
  return (
    <>
      <path
        d="M211 470C204 484 199 500 197 520"
        fill="none"
        className={look.vein}
        strokeWidth="6"
        strokeLinecap="round"
      />
      <Leaf transform="translate(180 388) rotate(-14) scale(.2 .42)" look={look} />
      <Leaf transform="translate(122 416) rotate(-50) scale(.5)" look={look} />
      <Leaf transform="translate(300 270) rotate(24)" look={look} />
      <g transform="translate(300 270) rotate(24)">
        {SPOTS.map((spot) => (
          <g key={spot.x}>
            <circle cx={spot.x} cy={spot.y} r={spot.r} className={look.spot} />
            {near && (
              <circle
                cx={spot.x}
                cy={spot.y}
                r={spot.r + 9}
                fill="none"
                className="stroke-navy"
                strokeWidth="1.8"
                strokeDasharray="4 6"
              />
            )}
          </g>
        ))}
      </g>
    </>
  );
}

const PLAIN: Look = {
  blade: "fill-steel",
  half: "fill-rule",
  vein: "stroke-accent-bar",
  spot: "fill-navy-glow",
};
const NEAR: Look = {
  blade: "fill-cream",
  half: "fill-edge",
  vein: "stroke-accent-bar",
  spot: "fill-navy",
};

const LAYER = "absolute inset-0 size-full";
const LENS = "absolute top-[calc(var(--py)*100%)] left-[calc(var(--px)*100%)] w-[27%]";

/**
 * A leaf and a lens that wanders over it. A mouse takes the lens over, and it stays where the
 * mouse leaves it. The drawing carries no meaning that the text does not.
 */
export function LeafLens({ className }: Readonly<{ className?: string }>) {
  const { stage, follow, leave } = useLean<HTMLDivElement>();

  const hold = (event: PointerEvent) => {
    const el = stage.current;
    if (!el || event.pointerType !== "mouse") return;
    if (!el.hasAttribute("data-held")) {
      // Take over from where the lens is now, so that it glides to the mouse.
      const now = getComputedStyle(el);
      const [x, y] = [now.getPropertyValue("--px"), now.getPropertyValue("--py")];
      el.style.setProperty("--px", x);
      el.style.setProperty("--py", y);
      el.toggleAttribute("data-held", true);
      el.getBoundingClientRect();
    }
    follow(event);
  };

  return (
    <div
      ref={stage}
      onPointerMove={hold}
      onPointerLeave={leave}
      className={cn("roam relative aspect-[560/530] [--px:0.66] [--py:0.43]", className)}
      aria-hidden="true"
    >
      <svg viewBox="0 0 560 530" className={LAYER}>
        <circle
          cx="300"
          cy="268"
          r="244"
          fill="none"
          className="stroke-steel animate-orbit-back [transform-origin:300px_268px]"
          strokeWidth="1.5"
          strokeDasharray="3 10"
          opacity="0.55"
        />
        <Sprig look={PLAIN} />
      </svg>
      {/* The same leaf again, lit, and cut to the lens. */}
      <svg
        viewBox="0 0 560 530"
        className={cn(
          LAYER,
          "[clip-path:circle(13%_at_calc(var(--px)*100%)_calc(var(--py)*100%))]",
        )}
      >
        <rect width="560" height="530" className="fill-paper" />
        <Sprig look={NEAR} near />
      </svg>
      <div
        className={cn(
          LENS,
          "border-sand aspect-square -translate-1/2 rounded-full border-[5px] shadow-[0_14px_34px_-10px_rgb(0_0_0/0.55)]",
        )}
      />
    </div>
  );
}
