"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type PointerEvent } from "react";
import { ArrowIcon, CategoryIcon } from "@/components/icons";
import type { Schemas } from "@/lib/api/load";
import { cn } from "@/lib/utils";
import type { SkillGroup } from "./data";
import { projectsOf, skillsOf, type Pick } from "./links";

type ProjectSummary = Schemas["ProjectSummary"];

/** Projects that fit beside the board without scrolling. */
const LISTED = 7;

/** Calls back for a mouse only: a tap is a click, and must not count twice. */
function withMouse(act: () => void) {
  return (event: PointerEvent) => {
    if (event.pointerType === "mouse") act();
  };
}

/**
 * The skills, tied to the projects that prove them. A project lights the tools it uses, and a
 * tool lights the projects that use it. Pointing previews; a click keeps the choice.
 */
export function Arsenal({
  groups,
  projects,
  headingLevel = 3,
}: Readonly<{
  groups: readonly SkillGroup[];
  projects: readonly ProjectSummary[];
  headingLevel?: 2 | 3;
}>) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const first = projects[0];
  const [kept, setKept] = useState<Pick | null>(
    first ? { kind: "project", slug: first.slug } : null,
  );
  const [preview, setPreview] = useState<Pick | null>(null);
  const pick = preview ?? kept;
  const litSkills = skillsOf(pick, projects);
  const litProjects = projectsOf(pick, projects);
  const used = new Set(projects.flatMap(({ skills }) => skills.map(({ slug }) => slug)));

  const choose = (to: Pick) => ({
    onClick: () => {
      setKept(to);
      setPreview(null);
    },
    onPointerEnter: withMouse(() => {
      setPreview(to);
    }),
    onPointerLeave: withMouse(() => {
      setPreview(null);
    }),
  });

  return (
    <div
      className={cn(
        "grid gap-4 xl:gap-6",
        projects.length > 0 && "xl:grid-cols-[340px_minmax(0,1fr)]",
      )}
    >
      {projects.length > 0 && (
        <div className="bg-navy flex min-w-0 flex-col rounded-3xl p-5 md:p-7">
          <Heading className="text-[1.375rem] leading-tight font-bold text-white">
            Where I’ve used them
          </Heading>
          <p className="text-mist mt-2 leading-[1.5] text-pretty">
            Pick a project to light up its tools, or a marked tool to see its projects.
          </p>
          {/* A row to swipe on phones and tablets, a list beside the board on large screens. With
              many projects the list scrolls, instead of stretching the board beside it. */}
          <ul
            className={cn(
              "-mx-5 mt-5 flex snap-x gap-2.5 overflow-x-auto px-5 py-1 [scrollbar-width:none] md:-mx-7 md:grid md:auto-cols-[minmax(150px,1fr)] md:grid-flow-col md:px-7 xl:mx-0 xl:auto-cols-auto xl:grid-flow-row xl:gap-2 xl:p-0",
              projects.length > LISTED
                ? "xl:max-h-[620px] xl:overflow-y-auto xl:[scrollbar-width:thin] xl:[scrollbar-color:var(--color-rule)_transparent]"
                : "xl:flex-1 xl:auto-rows-fr xl:overflow-visible",
            )}
            aria-label="Projects"
          >
            {projects.map((project) => {
              const lit = litProjects.has(project.slug);
              return (
                <li
                  key={project.slug}
                  className="shrink-0 snap-start scroll-ml-5 md:min-w-0 md:scroll-ml-7"
                >
                  <button
                    type="button"
                    aria-pressed={lit}
                    {...choose({ kind: "project", slug: project.slug })}
                    className={cn(
                      "flex h-full w-[240px] items-center gap-3 rounded-2xl border p-2 text-left transition-colors duration-300 md:w-full md:flex-col md:items-stretch xl:flex-row xl:items-center",
                      lit
                        ? "border-sand bg-navy-glow text-white"
                        : "border-line text-mist hover:text-white",
                    )}
                  >
                    {project.cover ? (
                      <Image
                        src={project.cover.url}
                        alt=""
                        width={project.cover.width}
                        height={project.cover.height}
                        unoptimized
                        className="aspect-[2/1] w-24 shrink-0 rounded-[10px] object-cover md:w-full xl:w-24"
                      />
                    ) : (
                      <span className="bg-chip aspect-[2/1] w-24 shrink-0 rounded-[10px] md:w-full xl:w-24" />
                    )}
                    <span className="line-clamp-3 min-w-0 leading-[1.25] font-semibold md:mx-0.5 md:mb-1 md:text-[0.9375rem] xl:m-0 xl:text-base">
                      {project.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Follow pick={kept} projects={projects} />
        </div>
      )}

      <ul className="bg-paper divide-edge ring-edge flex min-w-0 flex-col divide-y rounded-3xl px-5 ring-1 ring-inset md:px-8">
        {groups.map((group, index) => (
          <li
            key={group.category}
            className="grid flex-1 content-center items-center gap-x-8 gap-y-4 py-6 md:grid-cols-[205px_minmax(0,1fr)] lg:grid-cols-[230px_minmax(0,1fr)] lg:py-7"
          >
            <div className="flex items-center gap-3.5">
              <span className="bg-navy text-sand grid size-11 shrink-0 place-items-center rounded-xl">
                <CategoryIcon index={index} className="size-6" />
              </span>
              <Heading className="text-ink text-[1.1875rem] leading-[1.2] font-bold text-balance">
                {group.category}
              </Heading>
            </div>
            <ul className="flex flex-wrap gap-2" aria-label={`${group.category} skills`}>
              {group.skills.map((skill) => (
                <li key={skill.slug}>
                  <Tool
                    name={skill.name}
                    lit={litSkills.has(skill.slug)}
                    events={
                      used.has(skill.slug) ? choose({ kind: "skill", slug: skill.slug }) : null
                    }
                  />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

type ToolProps = Readonly<{
  name: string;
  lit: boolean;
  /** Null when no project here uses it, so there is nothing to show for it. */
  events: Readonly<{
    onClick: () => void;
    onPointerEnter: (event: PointerEvent) => void;
    onPointerLeave: (event: PointerEvent) => void;
  }> | null;
}>;

const TOOL = "inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-1.5 font-medium";

function Tool({ name, lit, events }: ToolProps) {
  if (!events) return <span className={cn(TOOL, "border-edge text-ink border")}>{name}</span>;
  return (
    <button
      type="button"
      aria-pressed={lit}
      {...events}
      className={cn(
        TOOL,
        "border text-left transition-[background-color,color,border-color,translate] duration-300 motion-safe:hover:-translate-y-0.5",
        lit
          ? "bg-navy border-navy text-white"
          : "text-ink border-chip-edge hover:border-steel bg-white",
      )}
    >
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full transition-colors duration-300",
          lit ? "bg-sand" : "bg-accent-bar",
        )}
        aria-hidden="true"
      />
      {name}
    </button>
  );
}

/** Leads on from the kept choice: to the project itself, or to every project with the tool. */
function Follow({
  pick,
  projects,
}: Readonly<{ pick: Pick | null; projects: readonly ProjectSummary[] }>) {
  if (!pick) return null;
  const name =
    pick.kind === "project"
      ? projects.find(({ slug }) => slug === pick.slug)?.title
      : projects.flatMap(({ skills }) => skills).find(({ slug }) => slug === pick.slug)?.name;
  return (
    <Link
      href={
        pick.kind === "project"
          ? `/projects/${pick.slug}`
          : `/projects?skill=${encodeURIComponent(pick.slug)}`
      }
      className="group/follow text-sand mt-5 inline-flex items-start gap-2.5 leading-[1.35] font-semibold hover:text-white"
    >
      {pick.kind === "project" ? `Open ${name ?? "project"}` : `Projects with ${name ?? "it"}`}
      <ArrowIcon className="mt-1 size-4 shrink-0 transition-transform duration-300 group-hover/follow:translate-x-1" />
    </Link>
  );
}
