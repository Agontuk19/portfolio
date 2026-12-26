import { expect, test } from "vitest";
import { curve } from "./curve";

/** Every height in the path: points and the controls that bound the line between them. */
const heights = (path: string) =>
  [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((match) => Number(match[2]));

test("stays between its points", () => {
  const values = [0, 0, 90, 0, 40, 45, 100, 100];
  const drawn = heights(curve(values, 700));

  expect(Math.min(...drawn)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...drawn)).toBeLessThanOrEqual(100);
});

test("draws a level line through a single point", () => {
  expect(curve([5], 100)).toBe("M0 5L100 5");
});
