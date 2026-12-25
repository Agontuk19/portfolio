import { expect, test } from "vitest";
import { byKind } from "./kinds";

const role = (employment_type: string) => ({ employment_type });

test("leaves out a kind that has no entries", () => {
  expect(byKind([role("volunteer")]).map(({ name }) => name)).toEqual(["Volunteering"]);
  expect(byKind([])).toEqual([]);
});

test("puts every paid or contracted role under professional, before volunteering", () => {
  const groups = byKind([role("volunteer"), role("internship"), role("full_time")]);

  expect(groups.map(({ name, roles }) => [name, roles.length])).toEqual([
    ["Professional", 2],
    ["Volunteering", 1],
  ]);
});
