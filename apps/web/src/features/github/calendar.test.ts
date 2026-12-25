import { expect, test } from "vitest";
import { CELL, GAP, LEFT, TOP, layoutCalendar } from "./calendar";

const days = (start: string, count: number) =>
  Array.from({ length: count }, (_, i) => {
    const date = new Date(`${start}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + i);
    return { date: date.toISOString().slice(0, 10), count: i % 3, level: (i % 3) as 0 | 1 | 2 };
  });

test("puts each day in its weekday row, starting from the first day's weekday", () => {
  // 2026-01-01 is a Thursday.
  const { cells } = layoutCalendar(days("2026-01-01", 4));

  expect(cells[0]).toMatchObject({ x: LEFT, y: TOP + 4 * (CELL + GAP) });
  expect(cells[3]).toMatchObject({ x: LEFT + CELL + GAP, y: TOP });
});

test("labels each month once", () => {
  const { months } = layoutCalendar(days("2026-01-04", 70));

  expect(months.map((month) => month.text)).toEqual(["Jan", "Feb"]);
});

test("is sized to its weeks", () => {
  const { width, height } = layoutCalendar(days("2026-01-04", 14));

  expect(width).toBe(LEFT + 2 * (CELL + GAP));
  expect(height).toBe(TOP + 7 * (CELL + GAP));
});
