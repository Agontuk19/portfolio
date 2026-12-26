/** Small abstract shapes from the approved design. They carry no meaning. */

/** Joins drawing commands and coordinates into SVG path data. */
function path(...parts: (string | number)[]): string {
  return parts.map(String).join(" ");
}

export function DotGrid({
  x,
  y,
  columns,
  rows,
  gap = 22,
}: Readonly<{ x: number; y: number; columns: number; rows: number; gap?: number }>) {
  return (
    <g className="fill-rule">
      {Array.from({ length: columns * rows }, (_, i) => (
        <circle
          key={i}
          cx={x + (i % columns) * gap}
          cy={y + Math.floor(i / columns) * gap}
          r="2.2"
        />
      ))}
    </g>
  );
}

export function Plus({ x, y, size = 9 }: Readonly<{ x: number; y: number; size?: number }>) {
  return (
    <path
      d={path("M", x - size, y, "H", x + size, "M", x, y - size, "V", y + size)}
      className="stroke-steel"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  );
}

export function Sparkle({ x, y, r }: Readonly<{ x: number; y: number; r: number }>) {
  const q = r * 0.12;
  return (
    <path
      d={path(
        "M",
        x,
        y - r,
        "Q",
        x + q,
        y - q,
        x + r,
        y,
        "Q",
        x + q,
        y + q,
        x,
        y + r,
        "Q",
        x - q,
        y + q,
        x - r,
        y,
        "Q",
        x - q,
        y - q,
        x,
        y - r,
        "Z",
      )}
      className="fill-fog"
    />
  );
}
