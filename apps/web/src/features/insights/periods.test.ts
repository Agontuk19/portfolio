import { expect, test } from "vitest";
import { compare, countedDays, PERIODS, periodOf, pointsOf, spanOf } from "./periods";

const days = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    date: new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10),
    visitors: 1,
    views: 2,
  }));

test("an unknown period is 30 days", () => {
  expect(periodOf("7").days).toBe(7);
  expect(periodOf("8").days).toBe(30);
  expect(periodOf(["7", "7"]).days).toBe(30);
  expect(periodOf(undefined).days).toBe(30);
});

test("a month is drawn by day", () => {
  const points = pointsOf(days(30));

  expect(points).toHaveLength(30);
  expect(points[0]).toEqual({ label: "1 Jan", visitors: 1, views: 2 });
});

test("a year is drawn by week, without losing a day", () => {
  const points = pointsOf(days(365));

  expect(points).toHaveLength(52);
  expect(points[0]).toEqual({ label: "1 Jan to 8 Jan", visitors: 8, views: 16 });
  expect(points.at(-1)?.label).toBe("25 Dec to 31 Dec");
  expect(points.reduce((total, point) => total + point.visitors, 0)).toBe(365);
});

test("the time before counting began is left out", () => {
  const month = days(30);

  expect(countedDays(month, null)).toEqual([]);
  expect(countedDays(month, "2025-12-01")).toHaveLength(30);
  expect(countedDays(month, "2026-01-11")[0]?.date).toBe("2026-01-11");
  // A single day would not make a line.
  expect(countedDays(month, "2026-01-30")).toHaveLength(7);
  expect(spanOf(month, "2026-01-11", PERIODS[1])).toBe("since 11 Jan");
  expect(spanOf(month, "2026-01-01", PERIODS[1])).toBe("in the last 30 days");
});

test("compares only when there is something to compare with", () => {
  const [week] = PERIODS;

  expect(compare(5, null, week)).toBeNull();
  expect(compare(5, 0, week)).toBeNull();
  expect(compare(138, 100, week)).toBe("38% more than the 7 days before");
  expect(compare(50, 100, week)).toBe("50% fewer than the 7 days before");
  expect(compare(100, 100, week)).toBe("as many as in the 7 days before");
});
