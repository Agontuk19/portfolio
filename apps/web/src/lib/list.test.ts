import { expect, test } from "vitest";
import { moveTo, removeAt, replaceAt } from "./list";

test("an entry moves both ways", () => {
  expect(moveTo(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
  expect(moveTo(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  expect(moveTo(["a", "b", "c"], 1, 1)).toEqual(["a", "b", "c"]);
});

test("one entry is changed or removed", () => {
  expect(
    replaceAt(
      [
        { n: 1, x: "a" },
        { n: 2, x: "b" },
      ],
      1,
      { x: "c" },
    ),
  ).toEqual([
    { n: 1, x: "a" },
    { n: 2, x: "c" },
  ]);
  expect(removeAt(["a", "b"], 0)).toEqual(["b"]);
});
