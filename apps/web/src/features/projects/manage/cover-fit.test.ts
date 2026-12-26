import { expect, test } from "vitest";
import { uploadProblem } from "@/components/desk/upload";
import { fitCover } from "./cover-fit";

test.each([
  [954, 450, "none", 0],
  [1908, 900, "none", 0],
  [1200, 1200, "ends", 0.528],
  [1800, 500, "sides", 0.411],
])("a %i by %i image", (width, height, cut, hidden) => {
  const fit = fitCover(width, height);

  expect(fit.cut).toBe(cut);
  expect(fit.hidden).toBeCloseTo(hidden, 3);
});

test("warns when the part that is shown has too few pixels", () => {
  expect(fitCover(954, 450).isSmall).toBe(false);
  expect(fitCover(600, 283).isSmall).toBe(true);
  // Wide enough, but the visible middle is not.
  expect(fitCover(1000, 200).isSmall).toBe(true);
});

test("explains why a file cannot be a cover", () => {
  expect(uploadProblem({ type: "image/svg+xml", size: 10 })).toMatch(/JPEG, PNG or WebP/);
  expect(uploadProblem({ type: "image/png", size: 5 * 1024 * 1024 })).toMatch(/4 MB/);
  expect(uploadProblem({ type: "image/png", size: 10 })).toBeNull();
});
