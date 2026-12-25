import { climb, FlowEdge } from "./flow-edge";

const RIBBONS = [
  {
    path: climb(600, 194),
    className: "fill-accent-bar [--from:6%] [--rise:0.74] [--to:36%]",
    swell: "[animation-delay:-3s] [animation-duration:9s]",
  },
  {
    path: climb(680, 188),
    className: "fill-steel [--from:3%] [--rise:0.68] [--to:32%]",
    swell: "[animation-delay:-1s] [animation-duration:7s]",
  },
] as const;

/** The last bend: a page that ends in cream runs out into the footer's navy. */
export function PageEnd() {
  return (
    <div className="bg-cream overflow-x-clip">
      <FlowEdge
        crest={climb(760, 172)}
        echo={climb(720, 150, 212)}
        ribbons={RIBBONS}
        ground="fill-navy"
        echoTone="stroke-accent-bar"
        lightTone="stroke-sand"
        className="h-[72px] -scale-x-100 md:h-[104px] lg:h-[150px]"
      />
    </div>
  );
}
