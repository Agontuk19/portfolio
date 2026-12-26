import { TileTitle } from "./tile";

export type Row = Readonly<{ key: string; name: string; count: number }>;

/** Named amounts, largest first, each with a bar to compare them by. */
export function Bars({
  title,
  unit,
  rows,
}: Readonly<{ title: string; unit: string; rows: readonly Row[] }>) {
  const most = Math.max(1, ...rows.map(({ count }) => count));
  return (
    <>
      <div className="relative flex flex-wrap items-baseline justify-between gap-x-4">
        <TileTitle>{title}</TileTitle>
        {rows.length > 0 && <span className="text-slate">{unit}</span>}
      </div>
      {rows.length === 0 ? (
        <p className="text-slate relative mt-4">Nothing in this period.</p>
      ) : (
        <ul className="relative mt-4 grid gap-3.5">
          {rows.map(({ key, name, count }, index) => (
            <li key={key}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="line-clamp-2 min-w-0">{name}</span>
                <b className="font-semibold whitespace-nowrap tabular-nums">
                  {count.toLocaleString("en")}
                </b>
              </div>
              <Meter share={count / most} order={index} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** A bar from 0 to 1. Decorative: the number is always written beside it. */
export function Meter({ share, order = 0 }: Readonly<{ share: number; order?: number }>) {
  return (
    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-(--track)" aria-hidden="true">
      <div
        className="animate-fill h-full origin-left rounded-full bg-(--bar)"
        style={{
          width: `${String(Math.min(1, share) * 100)}%`,
          minWidth: "0.375rem",
          animationDelay: `${String(250 + order * 70)}ms`,
        }}
      />
    </div>
  );
}
