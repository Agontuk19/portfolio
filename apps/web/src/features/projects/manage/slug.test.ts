import { expect, test } from "vitest";
import { slugFrom } from "./slug";

test.each([
  ["Mars Rover Terrain Segmentation", "mars-rover-terrain-segmentation"],
  ["  Café: élan & more!  ", "cafe-elan-more"],
  ["বাংলা", ""],
  [`${"a".repeat(119)} b`, "a".repeat(119)],
])("%s", (title, slug) => {
  expect(slugFrom(title)).toBe(slug);
});
