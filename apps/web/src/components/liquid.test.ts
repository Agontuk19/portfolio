import { expect, test } from "vitest";
import { hill, smooth, Spring } from "./liquid";

test("a spring comes to rest at its target", () => {
  const spring = new Spring(0);
  for (let i = 0; i < 240; i++) spring.step(10, 1 / 60);

  expect(spring.value).toBeCloseTo(10, 2);
});

test("a hill is highest at its center and gone further away", () => {
  expect(hill(100, 100, 50)).toBe(1);
  expect(hill(400, 100, 50)).toBeLessThan(0.001);
});

test("a line runs through its first and last height, along either axis", () => {
  expect(smooth([1, 2, 3], 10, false)).toBe("L0.0 1.0Q10.0 2.0 15.0 2.5L20.0 3.0");
  expect(smooth([1, 2, 3], 10, true)).toBe("L1.0 0.0Q2.0 10.0 2.5 15.0L3.0 20.0");
});
