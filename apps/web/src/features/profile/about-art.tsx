import { cn } from "@/lib/utils";

/*
 * Drawings for the About section. They carry no meaning that the text does not, so all are
 * hidden from assistive technology. The moving parts have a still twin for reduced motion.
 */

/**
 * A hairline that carries the title across to the far edge and ends in the hero's sparkle.
 * Now and then a small light glides along it.
 */
export function TitleRule({ className }: Readonly<{ className?: string }>) {
  return (
    <div className={cn("items-center gap-4", className)} aria-hidden="true">
      <div className="bg-chip-edge relative h-px flex-1 overflow-x-clip">
        <div className="animate-glide absolute inset-x-0 -top-[2px] opacity-0 motion-reduce:hidden">
          <span className="bg-accent-bar block size-[5px] rounded-full" />
        </div>
      </div>
      <svg viewBox="-10 -10 20 20" className="animate-twinkle size-3.5 shrink-0">
        <path
          d="M0 -10Q1.2 -1.2 10 0Q1.2 1.2 0 10Q-1.2 1.2 -10 0Q-1.2 -1.2 0 -10Z"
          className="fill-accent-bar"
        />
      </svg>
    </div>
  );
}

const ROUTE = "M318 100C276 150 262 212 196 206C150 202 150 150 112 152";

const NODES = [
  { x: 282, y: 50, r: 5 },
  { x: 318, y: 100, r: 6 },
  { x: 346, y: 38, r: 4 },
  { x: 374, y: 88, r: 5 },
] as const;

/**
 * The quote, drawn: what is already known sits connected inside the ring, and a light keeps
 * leaving it for a point that lies outside.
 */
export function BeyondArt({ className }: Readonly<{ className?: string }>) {
  return (
    <svg viewBox="0 0 400 260" className={className} aria-hidden="true">
      <circle cx="336" cy="64" r="142" className="fill-navy-raised" />
      <g className="animate-orbit-back [transform-origin:336px_64px]">
        <circle
          cx="336"
          cy="64"
          r="100"
          fill="none"
          className="stroke-rule"
          strokeWidth="1.8"
          strokeDasharray="4 9"
        />
      </g>
      <path
        d="M282 50L318 100L346 38ZM318 100L374 88L346 38"
        fill="none"
        className="stroke-steel"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {NODES.map((node) => (
        <circle key={node.x} cx={node.x} cy={node.y} r={node.r} className="fill-accent-bar" />
      ))}
      <path
        d={ROUTE}
        fill="none"
        className="stroke-steel"
        strokeWidth="1.5"
        strokeDasharray="1 7"
        strokeLinecap="round"
      />
      <circle cx="112" cy="152" r="5" className="fill-sand" />
      <circle cx="112" cy="152" r="12" fill="none" className="stroke-sand" opacity="0.35" />
      <g className="motion-reduce:hidden">
        <circle r="3.5" className="fill-sand" opacity="0">
          <animateMotion
            dur="6s"
            repeatCount="indefinite"
            path={ROUTE}
            keyPoints="0;1;1"
            keyTimes="0;0.6;1"
            calcMode="linear"
          />
          <animate
            attributeName="opacity"
            dur="6s"
            repeatCount="indefinite"
            values="0;1;1;0;0"
            keyTimes="0;0.08;0.56;0.6;1"
          />
        </circle>
        {/* The far point answers when the light arrives. */}
        <circle cx="112" cy="152" r="5" fill="none" className="stroke-sand" opacity="0">
          <animate
            attributeName="r"
            dur="6s"
            repeatCount="indefinite"
            values="5;5;30;30"
            keyTimes="0;0.6;0.85;1"
          />
          <animate
            attributeName="opacity"
            dur="6s"
            repeatCount="indefinite"
            values="0;0;0.7;0;0"
            keyTimes="0;0.59;0.61;0.85;1"
          />
        </circle>
      </g>
    </svg>
  );
}
