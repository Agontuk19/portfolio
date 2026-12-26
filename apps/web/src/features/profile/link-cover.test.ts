import { expect, test } from "vitest";
import { shortHeadline } from "./link-cover";

test.each([
  [
    "Making small tools through practice, exploring care and craft.",
    "Making small tools through practice",
  ],
  ["Making small tools.", "Making small tools"],
  ["Making small tools", "Making small tools"],
  ["Version 2.5 of everything", "Version 2.5 of everything"],
  ["", ""],
])("the cover shows the opening of %j", (headline, expected) => {
  expect(shortHeadline(headline)).toBe(expected);
});
