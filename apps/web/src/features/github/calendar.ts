import type { ContributionDay } from "@/lib/github/contributions";

export const CELL = 15;
export const GAP = 4;
export const LEFT = 46;
export const TOP = 30;

export type Cell = Readonly<{ x: number; y: number; day: ContributionDay }>;
export type MonthLabel = Readonly<{ x: number; text: string }>;

const MONTH = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });

function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** Places each day in a column per week, Sunday at the top, as GitHub does. */
export function layoutCalendar(days: readonly ContributionDay[]): {
  cells: Cell[];
  months: MonthLabel[];
  width: number;
  height: number;
} {
  const first = days[0];
  const offset = first ? weekday(first.date) : 0;
  const cells = days.map((day, index) => {
    const slot = offset + index;
    const week = Math.floor(slot / 7);
    return { x: LEFT + week * (CELL + GAP), y: TOP + (slot % 7) * (CELL + GAP), day };
  });
  const months: MonthLabel[] = [];
  let previous = "";
  for (const cell of cells) {
    const month = cell.day.date.slice(0, 7);
    // Label a month at its first full column, and leave no label hanging past the end.
    if (month !== previous && weekday(cell.day.date) === 0) {
      previous = month;
      months.push({ x: cell.x, text: MONTH.format(new Date(`${cell.day.date}T00:00:00Z`)) });
    }
  }
  const weeks = Math.ceil((offset + days.length) / 7);
  const width = LEFT + weeks * (CELL + GAP);
  if (months.at(-1) && width - (months.at(-1)?.x ?? 0) < 3 * (CELL + GAP)) months.pop();
  return { cells, months, width, height: TOP + 7 * (CELL + GAP) };
}
