import { expect, test } from "vitest";
import { describeOwner, shortName } from "./describe";

const profile = { display_name: "Example Ada Lovelace", headline: "Builds engines." };

test("the introduction describes the owner, led by the name", () => {
  const home_intro_markdown =
    "Student at **Example University**,\nworking on [engines](/projects).";

  expect(describeOwner({ ...profile, home_intro_markdown })).toBe(
    "Example Ada Lovelace: Student at Example University, working on engines.",
  );
});

test("a name that is already in the introduction is not repeated", () => {
  const home_intro_markdown = "Example Ada Lovelace studies engines.";

  expect(describeOwner({ ...profile, home_intro_markdown })).toBe(home_intro_markdown);
});

test.each([null, "", "  "])("the headline stands in for the introduction %j", (intro) => {
  expect(describeOwner({ ...profile, home_intro_markdown: intro })).toBe(
    "Example Ada Lovelace: Builds engines.",
  );
});

test("a long description ends at a whole word", () => {
  const text = describeOwner({ ...profile, home_intro_markdown: "engines ".repeat(60) });

  expect(text.length).toBeLessThanOrEqual(201);
  expect(text).toMatch(/ engines…$/);
});

test.each([
  ["Example Ada Lovelace", "Ada Lovelace"],
  ["Ada Lovelace", undefined],
  ["Ada", undefined],
])("the short name of %j is %j", (name, expected) => {
  expect(shortName(name)).toBe(expected);
});
