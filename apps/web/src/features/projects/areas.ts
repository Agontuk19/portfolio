import type { ProjectSummary } from "./data";

export type Area = Readonly<{ slug: string; name: string; count: number }>;

/** An area's name as it appears in the address: "NLP/LLMs" becomes "nlp-llms". */
export function areaSlug(name: string): string {
  return (
    name
      .toLowerCase()
      // Letters and digits of any script, so that a Bangla name gets an address too. Its vowel
      // signs are marks.
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "")
  );
}

/** The areas the projects cover, in the order the projects introduce them. */
export function areasOf(projects: readonly Pick<ProjectSummary, "area">[]): Area[] {
  const areas = new Map<string, Area>();
  for (const { area } of projects) {
    if (!area) continue;
    const slug = areaSlug(area);
    areas.set(slug, { slug, name: area, count: (areas.get(slug)?.count ?? 0) + 1 });
  }
  return [...areas.values()];
}
