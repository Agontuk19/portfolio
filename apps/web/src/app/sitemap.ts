import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { loadProjects } from "@/features/projects/data";
import { readSiteUrl } from "@/lib/env";

/** Every public page. It is empty on previews, which search engines should not list. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const site = readSiteUrl();
  if (!site) return [];
  const projects = await loadProjects();
  // Search engines keep the last good copy, while a shorter one would drop the projects.
  if (!projects.ok) throw new Error("The sitemap needs the projects.");
  return [
    "/",
    "/projects",
    "/experience",
    "/skills",
    ...projects.value.items.map(({ slug }) => `/projects/${slug}`),
  ].map((path) => ({ url: `${site}${path}` }));
}
