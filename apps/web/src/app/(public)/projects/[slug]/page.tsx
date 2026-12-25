import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getProject } from "@/features/projects/data";
import { ProjectDetail } from "@/features/projects/project-detail";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: Readonly<{ params: Params }>): Promise<Metadata> {
  const project = await getProject((await params).slug);
  return project ? { title: project.title, description: project.summary } : {};
}

export default async function ProjectPage({ params }: Readonly<{ params: Params }>) {
  await connection();
  // A draft and a project that never existed look the same.
  const project = await getProject((await params).slug);
  if (!project) notFound();
  return <ProjectDetail project={project} />;
}
