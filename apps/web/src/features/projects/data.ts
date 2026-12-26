import "server-only";

import { cache } from "react";
import { cachedRead, tags } from "@/lib/api/cache";
import { apiGet, apiPath, isNotFound } from "@/lib/api/client";
import { load, type Loaded, type Schemas } from "@/lib/api/load";

export type ProjectSummary = Schemas["ProjectSummary"];
export type ProjectDetail = Schemas["ProjectDetail"];
export type ProjectPage = Schemas["ProjectPage"];

/** The home page shows at most three. */
const FEATURED_LIMIT = 3;
/** The most the API gives at once, and far more than one person's projects. */
const EVERY_PROJECT = 100;

// Matches the API's slug rule, so that malformed addresses never reach the backend.
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isSlug(value: string): boolean {
  return value.length <= 120 && SLUG.test(value);
}

export function loadFeaturedProjects(): Promise<Loaded<ProjectPage>> {
  const options = { query: { featured: true, page_size: FEATURED_LIMIT } };
  return load("Featured projects", () =>
    cachedRead([apiPath("/api/v1/projects", options)], tags.projects, () =>
      apiGet("/api/v1/projects", options),
    ),
  );
}

export function loadProjects(skill?: string): Promise<Loaded<ProjectPage>> {
  const options = { query: { skill, page_size: EVERY_PROJECT } };
  return load("Projects", () =>
    cachedRead([apiPath("/api/v1/projects", options)], tags.projects, () =>
      apiGet("/api/v1/projects", options),
    ),
  );
}

/**
 * One published project, or null when there is none. A missing project is not cached,
 * so that it appears as soon as it is published. Failures propagate to the error page.
 */
export const getProject = cache(async (slug: string): Promise<ProjectDetail | null> => {
  if (!isSlug(slug)) return null;
  const options = { path: { slug } };
  try {
    return await cachedRead([apiPath("/api/v1/projects/{slug}", options)], tags.projects, () =>
      apiGet("/api/v1/projects/{slug}", options),
    );
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
});
