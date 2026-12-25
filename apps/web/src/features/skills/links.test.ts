import { describe, expect, it } from "vitest";
import { projectsOf, skillsOf } from "./links";

const PROJECTS = [
  { slug: "chat", skills: [{ slug: "python" }, { slug: "pytorch" }] },
  { slug: "shop", skills: [{ slug: "react" }] },
  { slug: "rover", skills: [{ slug: "python" }] },
];

describe("a picked project", () => {
  const pick = { kind: "project", slug: "chat" } as const;

  it("lights itself and the skills it uses", () => {
    expect([...projectsOf(pick, PROJECTS)]).toEqual(["chat"]);
    expect([...skillsOf(pick, PROJECTS)]).toEqual(["python", "pytorch"]);
  });
});

describe("a picked skill", () => {
  const pick = { kind: "skill", slug: "python" } as const;

  it("lights itself and every project that uses it", () => {
    expect([...skillsOf(pick, PROJECTS)]).toEqual(["python"]);
    expect([...projectsOf(pick, PROJECTS)]).toEqual(["chat", "rover"]);
  });
});

it("lights nothing without a choice, or for a project that is gone", () => {
  expect(skillsOf(null, PROJECTS).size + projectsOf(null, PROJECTS).size).toBe(0);
  expect(skillsOf({ kind: "project", slug: "gone" }, PROJECTS).size).toBe(0);
});
