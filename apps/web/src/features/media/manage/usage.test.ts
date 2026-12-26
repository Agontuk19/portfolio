import { expect, test } from "vitest";
import { describeUse } from "./usage";

test.each([
  [[], "Not used"],
  [["Mars Rover"], "Used by Mars Rover"],
  [["Portrait", "Resume"], "Used by Portrait and Resume"],
  [["A", "B", "C"], "Used by A and 2 more"],
])("%j", (names, expected) => {
  expect(describeUse(names)).toBe(expected);
});
