import "server-only";

import { apiCall, isNotFound } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/load";

export type ManagedProject = Schemas["AdminProject"];
export type ManagedProjectItem = Schemas["AdminProjectListItem"];
export type SkillChoice = Schemas["SkillChoice"];

// Reads for the owner are never cached: they include drafts and must be current.

export async function listManagedProjects(token: string): Promise<ManagedProjectItem[]> {
  return (await apiCall("get", "/api/v1/admin/projects", { token })).items;
}

export async function findManagedProject(
  token: string,
  id: string,
): Promise<ManagedProject | null> {
  try {
    return await apiCall("get", "/api/v1/admin/projects/{project_id}", {
      token,
      path: { project_id: id },
    });
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function listSkillChoices(token: string): Promise<SkillChoice[]> {
  return (await apiCall("get", "/api/v1/admin/skills", { token })).items;
}

/** The titles of the other projects that hold a place on the home page. */
export function othersOnHomePage(
  projects: readonly ManagedProjectItem[],
  id: string | null,
): string[] {
  return projects
    .filter((project) => project.is_featured && project.id !== id)
    .map((project) => project.title);
}

export function areasOf(projects: readonly ManagedProjectItem[]): string[] {
  return [...new Set(projects.flatMap((project) => project.area ?? []))].sort();
}
