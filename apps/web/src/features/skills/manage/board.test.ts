import { expect, test } from "vitest";
import {
  addSkill,
  boardFrom,
  moveSkill,
  removeSkill,
  renameSkill,
  toInput,
  type Board,
} from "./board";

const skill = (name: string, projects = 0) => ({ id: name, slug: name, name, projects });
const board = boardFrom({
  groups: [
    { id: "g1", name: "One", skills: [skill("a", 2), skill("b"), skill("c")] },
    { id: "g2", name: "Two", skills: [skill("d")] },
  ],
  unlisted: [skill("e")],
});
const names = (value: Board) => value.map(({ skills }) => skills.map(({ name }) => name).join(""));

test("a skill moves within its group and to another", () => {
  expect(names(moveSkill(board, "a", "g1", 2))).toEqual(["bca", "d", "e"]);
  expect(names(moveSkill(board, "c", "g2", 0))).toEqual(["ab", "cd", "e"]);
  expect(names(moveSkill(board, "c", "unlisted"))).toEqual(["ab", "d", "ec"]);
});

test("moving to the same place or past the ends changes nothing", () => {
  expect(moveSkill(board, "a", "g1", 0)).toBe(board);
  expect(moveSkill(board, "a", "g1", -1)).toBe(board);
  expect(moveSkill(board, "missing", "g1")).toBe(board);
});

test("a skill that a project uses stays", () => {
  expect(removeSkill(board, "a")).toBe(board);
  expect(names(removeSkill(board, "b"))).toEqual(["ac", "d", "e"]);
});

test("a name is only added once, whatever its case", () => {
  expect(addSkill(board, "g2", " A ", "k")).toBe(board);
  expect(addSkill(board, "g2", " ", "k")).toBe(board);
  expect(names(addSkill(board, "g2", " f ", "k"))).toEqual(["abc", "df", "e"]);
});

test("the last skill of a group stays, because the group has a card on the site", () => {
  expect(moveSkill(board, "d", "g1")).toBe(board);
  expect(removeSkill(board, "d")).toBe(board);
  expect(names(moveSkill(board, "e", "g2"))).toEqual(["abc", "de", ""]);
});

test("what is sent has no ID for a new skill", () => {
  const { groups, unlisted } = toInput(addSkill(renameSkill(board, "d", "D"), "g2", "f", "k"));

  expect(groups[1]).toEqual({
    id: "g2",
    name: "Two",
    skills: [
      { id: "d", name: "D" },
      { id: null, name: "f" },
    ],
  });
  expect(unlisted).toEqual([{ id: "e", name: "e" }]);
});
