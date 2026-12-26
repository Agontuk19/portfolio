import { cn } from "@/lib/utils";

/**
 * The hero's curve, mirrored: it falls from the right edge to its lowest point at `foot`,
 * then lifts again to `left`, so the land never runs flat.
 */
export function climb(foot: number, left: number, lowest = 240): string {
  const run = 1440 - foot;
  const points = [
    `${String(1440 - run * 0.46)} 14 ${String(foot + run * 0.44)} ${String(lowest)} ${String(foot)} ${String(lowest)}`,
    `${String(foot * 0.58)} ${String(lowest)} ${String(foot * 0.42)} ${String(left)} 0 ${String(left)}`,
  ];
  // Level at both ends and at the foot, so it stays smooth wherever they are.
  return `M1440 14C${points.join("C")}`;
}

type Ribbon = Readonly<{
  path: string;
  /** Its fill, and when (--from, --to) and how far (--rise) it rises. */
  className: string;
  swell: string;
}>;

type FlowEdgeProps = Readonly<{
  /** The outline of the ground that follows, in a 1440 by 240 box. */
  crest: string;
  echo: string;
  ribbons: readonly Ribbon[];
  /** Fill of the ground that follows. */
  ground: string;
  echoTone: string;
  lightTone: string;
  /** Height, and `-scale-x-100` to rise on the left instead. */
  className: string;
}>;

/**
 * The way from one section into the next: the next ground rises in a low crest, slim ribbons
 * and a hairline open out behind it with the scroll, and a small light runs along it. They
 * never quite stand still.
 */
export function FlowEdge({
  crest,
  echo,
  ribbons,
  ground,
  echoTone,
  lightTone,
  className,
}: FlowEdgeProps) {
  return (
    <div className="crests" aria-hidden="true">
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        className={cn("block w-full", className)}
      >
        <g className="crest [--from:14%] [--rise:0.86] [--to:52%]">
          <path
            d={echo}
            fill="none"
            className={cn(
              "animate-swell [transform-origin:50%_100%] [animation-duration:11s]",
              echoTone,
            )}
            strokeWidth="1.25"
            vectorEffect="non-scaling-stroke"
          />
        </g>
        {ribbons.map((ribbon) => (
          <g key={ribbon.path} className={cn("crest", ribbon.className)}>
            <path
              d={`${ribbon.path}V240H1440Z`}
              className={cn("animate-swell [transform-origin:50%_100%]", ribbon.swell)}
            />
          </g>
        ))}
        <g className="crest [--from:0%] [--rise:0.62] [--to:34%]">
          <path d={`${crest}V240H1440Z`} className={ground} />
          {/* A round line cap that keeps its shape while the curve is stretched. */}
          <path
            d="M0 0h0.01"
            className={cn("motion-reduce:hidden", lightTone)}
            strokeWidth="7"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            opacity="0"
          >
            <animateMotion
              dur="8s"
              repeatCount="indefinite"
              path={crest}
              keyPoints="0;1;1"
              keyTimes="0;0.7;1"
              calcMode="linear"
            />
            <animate
              attributeName="opacity"
              dur="8s"
              repeatCount="indefinite"
              values="0;1;1;0;0"
              keyTimes="0;0.08;0.6;0.7;1"
            />
          </path>
        </g>
      </svg>
    </div>
  );
}
