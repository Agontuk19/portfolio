/*
 * One small moving drawing for each skill category, by position. They carry no meaning that
 * the category's name does not. Colours come from the card: `--line`, `--fill` and `--spark`.
 */

const LINE = "stroke-(--line)";
const FILL = "fill-(--fill)";
const SPARK = "fill-(--spark)";

/** A light that runs along a line and rests before it starts again. */
function Runner({ path, seconds }: Readonly<{ path: string; seconds: number }>) {
  const dur = `${String(seconds)}s`;
  return (
    <circle r="4" className={`${SPARK} motion-reduce:hidden`} opacity="0">
      <animateMotion
        dur={dur}
        repeatCount="indefinite"
        path={path}
        keyPoints="0;1;1"
        keyTimes="0;0.7;1"
        calcMode="linear"
      />
      <animate
        attributeName="opacity"
        dur={dur}
        repeatCount="indefinite"
        values="0;1;1;0;0"
        keyTimes="0;0.08;0.64;0.7;1"
      />
    </circle>
  );
}

/** Words in a row, each arc one word attending to another. */
function Attention() {
  const words = [20, 60, 100, 140, 180];
  return (
    <>
      <g fill="none" strokeWidth="1.8" className={LINE}>
        <path d="M20 92C20 20 140 20 140 92" />
        <path d="M60 92C60 56 100 56 100 92" />
        <path d="M100 92C100 38 180 38 180 92" />
      </g>
      {words.map((x) => (
        <rect key={x} x={x - 13} y="92" width="26" height="12" rx="6" className={FILL} />
      ))}
      <rect x="127" y="92" width="26" height="12" rx="6" className={SPARK} />
      <Runner path="M20 92C20 20 140 20 140 92" seconds={5} />
    </>
  );
}

/** A small network, with a signal passing through it. */
function Network() {
  const layers = [
    { x: 24, ys: [34, 60, 86] },
    { x: 100, ys: [18, 46, 74, 102] },
    { x: 176, ys: [46, 74] },
  ];
  const links = layers
    .slice(1)
    .flatMap((to, index) =>
      (layers[index]?.ys ?? []).flatMap((from) =>
        to.ys.map(
          (y) => `M${String(layers[index]?.x)} ${String(from)}L${String(to.x)} ${String(y)}`,
        ),
      ),
    );
  return (
    <>
      <path d={links.join("")} className={LINE} strokeWidth="1.2" opacity="0.7" />
      {layers.flatMap(({ x, ys }) =>
        ys.map((y) => (
          <circle key={`${String(x)}-${String(y)}`} cx={x} cy={y} r="7" className={FILL} />
        )),
      )}
      <circle cx="176" cy="46" r="7" className={SPARK} />
      <Runner path="M24 86L100 46L176 46" seconds={4} />
    </>
  );
}

/** Lines of code, with the caret waiting at the end of the last. */
function Code() {
  const lines = [
    { x: 34, y: 22, w: 78 },
    { x: 54, y: 44, w: 104 },
    { x: 54, y: 66, w: 64 },
    { x: 34, y: 88, w: 46 },
  ];
  return (
    <>
      {lines.map(({ x, y, w }) => (
        <rect key={y} x={x} y={y} width={w} height="10" rx="5" className={FILL} />
      ))}
      <rect x="88" y="83" width="5" height="20" rx="2.5" className={`${SPARK} animate-caret`} />
    </>
  );
}

/** A page being laid out: one block lifts away from the rest. */
function Page() {
  return (
    <>
      <rect
        x="30"
        y="12"
        width="140"
        height="96"
        rx="12"
        fill="none"
        className={LINE}
        strokeWidth="1.8"
      />
      <path d="M30 34H170" className={LINE} strokeWidth="1.8" />
      <circle cx="44" cy="23" r="3" className={FILL} />
      <circle cx="55" cy="23" r="3" className={FILL} />
      <rect x="42" y="46" width="52" height="50" rx="7" className={FILL} />
      <rect x="104" y="76" width="54" height="20" rx="7" className={FILL} />
      <g className="animate-float [animation-duration:3.5s]">
        <rect x="104" y="48" width="54" height="20" rx="7" className={SPARK} />
      </g>
    </>
  );
}

/** A branch that leaves the main line and comes back to it. */
function Branch() {
  const side = "M20 84H52C76 84 72 36 96 36H112C136 36 132 84 156 84H180";
  return (
    <>
      <path d="M20 84H180" className={LINE} strokeWidth="1.8" />
      <path d={side} fill="none" className={LINE} strokeWidth="1.8" />
      {[20, 52, 104, 156].map((x) => (
        <circle key={x} cx={x} cy="84" r="6.5" className={FILL} />
      ))}
      <circle cx="104" cy="36" r="6.5" className={FILL} />
      <circle cx="180" cy="84" r="6.5" className={SPARK} />
      <Runner path={side} seconds={5} />
    </>
  );
}

const DRAWINGS = [Attention, Network, Code, Page, Branch] as const;

export function SkillArt({ index, className }: Readonly<{ index: number; className?: string }>) {
  const Drawing = DRAWINGS[index % DRAWINGS.length] ?? Attention;
  return (
    <svg viewBox="0 0 200 120" className={className} aria-hidden="true">
      <Drawing />
    </svg>
  );
}
