import type { Schemas } from "@/lib/api/load";
import { TileTitle } from "./tile";
import { deviceName } from "./wording";

const TONES = {
  phone: "var(--color-navy)",
  computer: "var(--color-steel)",
  tablet: "var(--color-paper)",
} as const;
const RADIUS = 40;
const AROUND = 2 * Math.PI * RADIUS;
// The ground shows between two parts.
const GAP = 3;

const toneOf = (name: string) => TONES[name as keyof typeof TONES];

/** What visitors hold in their hands. The largest share leads. */
export function Devices({ devices }: Readonly<{ devices: readonly Schemas["NamedCount"][] }>) {
  const total = devices.reduce((sum, { count }) => sum + count, 0);
  const [first] = devices;
  if (!first || total === 0) {
    return (
      <>
        <TileTitle>Devices</TileTitle>
        <p className="text-slate relative mt-4">Nothing in this period.</p>
      </>
    );
  }
  const percent = (count: number) => `${String(Math.round((count / total) * 100))}%`;
  const parts = devices.map(({ name, count }, index) => ({
    name,
    length: (count / total) * AROUND,
    start: (devices.slice(0, index).reduce((sum, item) => sum + item.count, 0) / total) * AROUND,
  }));
  return (
    <>
      <div className="relative flex items-start justify-between gap-4">
        <TileTitle>Devices</TileTitle>
        <svg
          viewBox="0 0 100 100"
          className="size-26 min-w-0 shrink -rotate-90 xl:size-30"
          aria-hidden="true"
        >
          {parts.map(({ name, length, start }) => (
            <circle
              key={name}
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke={toneOf(name)}
              strokeWidth="13"
              strokeDasharray={`${String(parts.length > 1 ? Math.max(1, length - GAP) : length)} ${String(AROUND)}`}
              strokeDashoffset={-start}
            />
          ))}
        </svg>
      </div>
      <div className="relative mt-auto pt-6">
        <p className="text-5xl leading-none font-bold tracking-[-0.03em]">{percent(first.count)}</p>
        <p className="mt-1.5 text-lg">on {deviceName(first.name).toLowerCase()}</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
          {devices.map(({ name, count }) => (
            <li key={name} className="flex items-center gap-2">
              <span
                className="size-2.5 rounded-full"
                style={{ background: toneOf(name) }}
                aria-hidden="true"
              />
              {deviceName(name)} {percent(count)}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
