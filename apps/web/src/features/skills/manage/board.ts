import type { Schemas } from "@/lib/api/load";
import { moveTo, removeAt, replaceAt } from "@/lib/list";

/** Skills that projects can name but the skills section leaves out. Always the last list. */
export const UNLISTED = "unlisted";

export type Skill = Readonly<{
  /** Names the skill while editing. A new one has no ID yet. */
  key: string;
  id: string | null;
  name: string;
  /** How many projects name it. */
  projects: number;
}>;
export type Group = Readonly<{
  key: string;
  id: string | null;
  name: string;
  skills: readonly Skill[];
}>;
export type Board = readonly Group[];

export function boardFrom({ groups, unlisted }: Schemas["AdminSkillBoard"]): Board {
  const skillsOf = (skills: readonly Schemas["BoardSkill"][]) =>
    skills.map(({ id, name, projects }) => ({ key: id, id, name, projects }));
  return [
    ...groups.map(({ id, name, skills }) => ({ key: id, id, name, skills: skillsOf(skills) })),
    { key: UNLISTED, id: null, name: "Not on the site", skills: skillsOf(unlisted) },
  ];
}

export function toInput(board: Board): Schemas["SkillBoardInput"] {
  const skillsOf = (skills: readonly Skill[]) => skills.map(({ id, name }) => ({ id, name }));
  return {
    groups: board
      .filter(({ key }) => key !== UNLISTED)
      .map(({ id, name, skills }) => ({ id, name, skills: skillsOf(skills) })),
    unlisted: board.filter(({ key }) => key === UNLISTED).flatMap(({ skills }) => skillsOf(skills)),
  };
}

/** Where a skill is, or null if it is gone. */
export function placeOf(
  board: Board,
  key: string,
): Readonly<{ group: Group; index: number; skill: Skill }> | null {
  for (const group of board) {
    const index = group.skills.findIndex((skill) => skill.key === key);
    const skill = group.skills[index];
    if (skill) return { group, index, skill };
  }
  return null;
}

const withSkills = (board: Board, groupKey: string, skills: readonly Skill[]): Board =>
  board.map((group) => (group.key === groupKey ? { ...group, skills } : group));

/** Each group has its own card and drawing on the site, so its last skill stays. */
export const isLast = ({ key, skills }: Group) => key !== UNLISTED && skills.length === 1;

/** Puts a skill at a place in a group: its own or another. Without a place, at the end. */
export function moveSkill(board: Board, key: string, toGroup: string, to?: number): Board {
  const from = placeOf(board, key);
  const target = board.find((group) => group.key === toGroup);
  if (!from || !target) return board;
  if (from.group.key === toGroup) {
    const last = target.skills.length - 1;
    const index = Math.max(0, Math.min(to ?? last, last));
    if (index === from.index) return board;
    return withSkills(board, toGroup, moveTo(target.skills, from.index, index));
  }
  if (isLast(from.group)) return board;
  const without = withSkills(board, from.group.key, removeAt(from.group.skills, from.index));
  const at = to ?? target.skills.length;
  return withSkills(without, toGroup, [
    ...target.skills.slice(0, at),
    from.skill,
    ...target.skills.slice(at),
  ]);
}

export function renameSkill(board: Board, key: string, name: string): Board {
  const at = placeOf(board, key);
  if (!at) return board;
  return withSkills(board, at.group.key, replaceAt(at.group.skills, at.index, { name }));
}

export function removeSkill(board: Board, key: string): Board {
  const at = placeOf(board, key);
  // The API refuses it too: a project would lose the skill.
  if (!at || at.skill.projects > 0 || isLast(at.group)) return board;
  return withSkills(board, at.group.key, removeAt(at.group.skills, at.index));
}

/** Adds a skill at the end of a group, unless its name is on the board already. */
export function addSkill(board: Board, groupKey: string, name: string, key: string): Board {
  const group = board.find((item) => item.key === groupKey);
  if (!group || !name.trim() || findByName(board, name)) return board;
  return withSkills(board, groupKey, [
    ...group.skills,
    { key, id: null, name: name.trim(), projects: 0 },
  ]);
}

export function findByName(board: Board, name: string): Skill | undefined {
  const wanted = name.trim().toLowerCase();
  return board
    .flatMap(({ skills }) => skills)
    .find((skill) => skill.name.trim().toLowerCase() === wanted);
}

export function renameGroup(board: Board, key: string, name: string): Board {
  return board.map((group) => (group.key === key ? { ...group, name } : group));
}
