/** A project or a skill the visitor has pointed at. */
export type Pick = Readonly<{ kind: "project" | "skill"; slug: string }>;

type Tagged = Readonly<{ slug: string; skills: readonly Readonly<{ slug: string }>[] }>;

/** The skills to light: a project's own, or the one picked. */
export function skillsOf(pick: Pick | null, projects: readonly Tagged[]): ReadonlySet<string> {
  if (!pick) return new Set();
  if (pick.kind === "skill") return new Set([pick.slug]);
  const project = projects.find(({ slug }) => slug === pick.slug);
  return new Set(project?.skills.map(({ slug }) => slug));
}

/** The projects to light: the one picked, or every one that uses the skill. */
export function projectsOf(pick: Pick | null, projects: readonly Tagged[]): ReadonlySet<string> {
  if (!pick) return new Set();
  if (pick.kind === "project") return new Set([pick.slug]);
  return new Set(
    projects
      .filter(({ skills }) => skills.some(({ slug }) => slug === pick.slug))
      .map(({ slug }) => slug),
  );
}
