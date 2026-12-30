import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PageEnd } from "@/components/page-end";
import { SectionHeading } from "@/components/section-heading";
import { UnavailableNotice } from "@/components/unavailable-notice";
import { isSlug, loadProjects } from "@/features/projects/data";
import { ProjectGallery } from "@/features/projects/project-gallery";
import { loadSkillGroups } from "@/features/skills/data";
import { pageMetadata } from "@/features/profile/page-metadata";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata(
    "/projects",
    "Projects",
    (name) => `Software and AI projects by ${name}, with what works and what still needs fixing.`,
  );
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export default async function ProjectsPage({
  searchParams,
}: Readonly<{ searchParams: SearchParams }>) {
  await connection();
  const params = await searchParams;
  const requested = single(params.skill);
  // An invalid filter matches nothing, as the API would answer, without asking it.
  const skill = requested !== undefined && isSlug(requested) ? requested : undefined;

  const [projects, skillName] = await Promise.all([
    requested !== undefined && !skill
      ? { ok: true as const, value: { items: [] } }
      : loadProjects(skill),
    skill ? nameOf(skill) : undefined,
  ]);
  const items = projects.ok ? projects.value.items : [];
  const used =
    items.flatMap((project) => project.skills).find(({ slug }) => slug === skill)?.name ??
    skillName ??
    "this skill";

  return (
    <div className="bg-cream">
      <div className="mx-auto max-w-[1440px] px-[22px] pt-14 pb-[70px] lg:px-[50px]">
        <SectionHeading
          level={1}
          id="projects-title"
          title="Projects"
          intro="Systems I built and tested, with what works and what still needs fixing."
        />
        <div className="mt-10">
          {requested && items.length > 0 && (
            <p className="text-slate mb-6 text-lg">
              Projects that use <strong className="text-ink">{used}</strong>. <ShowAll />
            </p>
          )}
          {!projects.ok ? (
            <UnavailableNotice />
          ) : items.length > 0 ? (
            <ProjectGallery projects={items} />
          ) : (
            <p role="status" className="text-slate text-lg">
              {requested ? (
                <>
                  No projects use {used} yet. <ShowAll />
                </>
              ) : (
                "No projects are published yet."
              )}
            </p>
          )}
        </div>
      </div>
      <PageEnd />
    </div>
  );
}

function ShowAll() {
  return (
    <Link href="/projects" className="text-ink font-semibold underline underline-offset-4">
      Show all projects
    </Link>
  );
}

/** A skill's name, for when no project carries it. */
async function nameOf(slug: string): Promise<string | undefined> {
  const groups = await loadSkillGroups();
  if (!groups.ok) return undefined;
  return groups.value.flatMap((group) => group.skills).find((skill) => skill.slug === slug)?.name;
}
