import type { Schemas } from "@/lib/api/load";
import type { ProjectInput } from "./actions";
import type { Cover } from "./cover-picker";

/** What the editor holds. Text fields are never null, because inputs are not. */
export type ProjectForm = Readonly<{
  slug: string;
  title: string;
  summary: string;
  body: string;
  area: string;
  role: string;
  repositoryUrl: string;
  demoUrl: string;
  startedOn: string;
  endedOn: string;
  isFeatured: boolean;
  position: string;
  skillIds: readonly string[];
  cover: Cover | null;
}>;

export function emptyForm(position: number): ProjectForm {
  return {
    slug: "",
    title: "",
    summary: "",
    body: "",
    area: "",
    role: "",
    repositoryUrl: "",
    demoUrl: "",
    startedOn: "",
    endedOn: "",
    isFeatured: false,
    position: String(position),
    skillIds: [],
    cover: null,
  };
}

export function formFrom(project: Schemas["AdminProject"]): ProjectForm {
  return {
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    body: project.body_markdown ?? "",
    area: project.area ?? "",
    role: project.role ?? "",
    repositoryUrl: project.repository_url ?? "",
    demoUrl: project.demo_url ?? "",
    startedOn: project.started_on ?? "",
    endedOn: project.ended_on ?? "",
    isFeatured: project.is_featured,
    position: String(project.sort_order),
    skillIds: project.skill_ids,
    cover: project.cover,
  };
}

/** What the API receives. It turns blank optional text into "none" itself, except for dates. */
export function toInput(form: ProjectForm): ProjectInput {
  return {
    slug: form.slug,
    title: form.title,
    summary: form.summary,
    body_markdown: form.body,
    area: form.area,
    role: form.role,
    repository_url: form.repositoryUrl,
    demo_url: form.demoUrl,
    started_on: form.startedOn || null,
    ended_on: form.endedOn || null,
    is_featured: form.isFeatured,
    sort_order: Number(form.position) || 0,
    skill_ids: [...form.skillIds],
    cover_media_id: form.cover?.id ?? null,
  };
}

/** The project as visitors would get it, for the preview. */
export function toPreview(
  form: ProjectForm,
  skills: readonly Schemas["SkillChoice"][],
): Schemas["ProjectDetail"] {
  return {
    slug: form.slug,
    title: form.title || "Untitled project",
    summary: form.summary || "The summary appears here.",
    body_markdown: form.body || null,
    area: form.area || null,
    role: form.role || null,
    repository_url: form.repositoryUrl || null,
    demo_url: form.demoUrl || null,
    started_on: form.startedOn || null,
    ended_on: form.endedOn || null,
    is_featured: form.isFeatured,
    cover: form.cover,
    skills: form.skillIds.flatMap((id) => {
      const skill = skills.find((choice) => choice.id === id);
      return skill ? [{ slug: skill.slug, name: skill.name }] : [];
    }),
    // Not shown anywhere on the page.
    published_at: "",
    updated_at: "",
  };
}
