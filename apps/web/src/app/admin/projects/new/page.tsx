import type { Metadata } from "next";
import {
  areasOf,
  listManagedProjects,
  listSkillChoices,
  othersOnHomePage,
} from "@/features/projects/manage/data";
import { emptyForm } from "@/features/projects/manage/form-state";
import { ProjectEditor } from "@/features/projects/manage/project-editor";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  const { token } = await requireSession();
  const [projects, skills] = await Promise.all([
    listManagedProjects(token),
    listSkillChoices(token),
  ]);
  const last = Math.max(-1, ...projects.map((project) => project.sort_order));
  return (
    <ProjectEditor
      id={null}
      initial={emptyForm(last + 1)}
      status="draft"
      slugLocked={false}
      skills={skills}
      areas={areasOf(projects)}
      onHomePage={othersOnHomePage(projects, null)}
    />
  );
}
