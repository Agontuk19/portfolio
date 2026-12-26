import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  areasOf,
  findManagedProject,
  listManagedProjects,
  listSkillChoices,
  othersOnHomePage,
} from "@/features/projects/manage/data";
import { formFrom } from "@/features/projects/manage/form-state";
import { ProjectEditor } from "@/features/projects/manage/project-editor";
import { requireSession } from "@/lib/auth/session";
import { isUuid } from "@/lib/format";

export const metadata: Metadata = { title: "Edit project" };

export default async function EditProjectPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const { token } = await requireSession();
  if (!isUuid(id)) notFound();
  const [project, projects, skills] = await Promise.all([
    findManagedProject(token, id),
    listManagedProjects(token),
    listSkillChoices(token),
  ]);
  if (!project) notFound();
  return (
    <ProjectEditor
      id={id}
      initial={formFrom(project)}
      status={project.status}
      slugLocked={project.published_at !== null}
      skills={skills}
      areas={areasOf(projects)}
      onHomePage={othersOnHomePage(projects, id)}
    />
  );
}
