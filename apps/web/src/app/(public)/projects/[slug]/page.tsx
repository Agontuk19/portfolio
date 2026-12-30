import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { StructuredData } from "@/components/structured-data";
import { loadProfile } from "@/features/profile/data";
import { getProject } from "@/features/projects/data";
import { ProjectDetail } from "@/features/projects/project-detail";
import { readSiteUrl } from "@/lib/env";
import { projectData } from "@/lib/search/structured-data";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: Readonly<{ params: Params }>): Promise<Metadata> {
  const project = await getProject((await params).slug);
  if (!project) return {};
  return {
    title: project.title,
    description: project.summary,
    alternates: { canonical: `/projects/${project.slug}` },
  };
}

export default async function ProjectPage({ params }: Readonly<{ params: Params }>) {
  await connection();
  // A draft and a project that never existed look the same.
  const project = await getProject((await params).slug);
  if (!project) notFound();
  const site = readSiteUrl();
  const profile = await loadProfile();
  const owner = profile.ok ? profile.value?.display_name : undefined;
  return (
    <>
      {site && <StructuredData data={projectData(site, project, owner)} />}
      <ProjectDetail project={project} />
    </>
  );
}
