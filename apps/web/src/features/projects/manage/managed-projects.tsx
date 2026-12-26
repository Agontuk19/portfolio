import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowIcon } from "@/components/icons";
import { TideLink } from "@/components/desk/pills";
import { Tilt } from "@/components/tilt";
import { CoverPlaceholder } from "../project-card";
import type { ManagedProjectItem } from "./data";
import { FEATURED_PLACES } from "./places";
import { StatusMark } from "./status-mark";

type Group = Readonly<{ title: string; note?: string; projects: readonly ManagedProjectItem[] }>;

/** Projects by where visitors find them, each in the order visitors see. */
function groupByPlace(projects: readonly ManagedProjectItem[]): Group[] {
  const live = projects.filter((project) => project.status === "published");
  const onHome = live.filter((project) => project.is_featured).slice(0, FEATURED_PLACES);
  const free = FEATURED_PLACES - projects.filter((project) => project.is_featured).length;
  return [
    {
      title: "Drafts",
      note: "Only you can see these",
      projects: projects.filter((project) => project.status === "draft"),
    },
    {
      title: "On the home page",
      ...(free > 0 && { note: `Room for ${String(free)} more` }),
      projects: onHome,
    },
    {
      title: "On the projects page",
      projects: live.filter((project) => !onHome.includes(project)),
    },
  ].filter((group) => group.projects.length > 0);
}

/**
 * One project: a row with a small cover on a phone, a framed card from tablets up. The cover is
 * never cut: its frame takes the shape of the image, and its edges stay in sight.
 */
function Tile({ project, index }: Readonly<{ project: ManagedProjectItem; index: number }>) {
  return (
    <li className="animate-rise" style={{ animationDelay: `${String(Math.min(index, 8) * 60)}ms` }}>
      <Tilt className="group relative flex items-center gap-4 p-3 md:bg-paper md:h-full md:flex-col md:items-stretch md:gap-0 md:rounded-[24px] md:p-3">
        <div className="tilt w-[42%] shrink-0 rounded-[8px] md:w-auto md:rounded-[12px]">
          <ViewTransition name={`cover-${project.id}`} share="cover" default="none">
            {project.cover ? (
              <Image
                src={project.cover.url}
                alt=""
                width={project.cover.width}
                height={project.cover.height}
                unoptimized
                loading={index < 6 ? "eager" : "lazy"}
                className="block h-auto w-full"
              />
            ) : (
              <CoverPlaceholder />
            )}
          </ViewTransition>
        </div>
        <div className="min-w-0 flex-1 md:flex md:flex-col md:px-2 md:pt-4 md:pb-1">
          <h3 className="text-[1.0625rem] leading-snug font-bold tracking-[-0.01em] text-pretty lg:text-xl lg:leading-tight">
            <Link
              href={`/admin/projects/${project.id}`}
              prefetch={false}
              className="after:absolute after:inset-0 after:content-['']"
            >
              {project.title}
            </Link>
          </h3>
          {/* Pushed down, so that these lines are level across a row whatever the titles are. */}
          <div className="text-slate mt-0.5 flex items-center justify-between gap-3 md:mt-auto md:pt-2">
            <p>{project.area ?? "No area yet"}</p>
            <span className="hidden xl:block">
              <StatusMark status={project.status} />
            </span>
          </div>
          <div className="mt-2 hidden items-center gap-1.5 md:flex">
            <svg
              viewBox="0 0 320 14"
              preserveAspectRatio="none"
              className="stroke-navy h-3.5 min-w-0 flex-1"
              aria-hidden="true"
            >
              <path
                d="M2 9C46 1 84 2 128 7S214 13 256 7 304 3 318 5"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                pathLength={1}
                className="trace"
              />
            </svg>
            <ArrowIcon className="size-4 shrink-0 -translate-x-3 opacity-0 transition-[translate,opacity] duration-300 ease-out group-focus-within:translate-x-0 group-focus-within:opacity-100 group-hover:translate-x-0 group-hover:opacity-100 group-hover:delay-200" />
          </div>
        </div>
        <ArrowIcon className="text-steel mr-1 size-4 shrink-0 md:hidden" />
      </Tilt>
    </li>
  );
}

/** Every project, grouped by where it shows. */
export function ManagedProjects({
  projects,
}: Readonly<{ projects: readonly ManagedProjectItem[] }>) {
  const groups = groupByPlace(projects);
  // Tiles arrive one after another across the groups.
  const starts = groups.map((_, position) =>
    groups.slice(0, position).reduce((count, group) => count + group.projects.length, 0),
  );
  return (
    <main className="mx-auto max-w-[1320px] px-5 pt-8 md:px-10 md:pt-12 lg:pb-20 xl:px-14">
      <header className="animate-rise flex items-end justify-between gap-4">
        <h1 className="text-[2.5rem] leading-none font-extrabold tracking-[-0.04em] md:text-6xl lg:text-7xl">
          Projects
        </h1>
        <TideLink href="/admin/projects/new">New project</TideLink>
      </header>
      {groups.map((group, position) => (
        <section key={group.title} className="mt-9 md:mt-12">
          <h2 className="text-lg font-semibold">
            {group.title}
            {group.note && (
              <span className="text-slate font-normal">, {group.note.toLowerCase()}</span>
            )}
          </h2>
          <ul className="bg-paper divide-edge mt-3 divide-y rounded-[24px] md:mt-4 md:grid md:grid-cols-3 md:gap-5 md:divide-y-0 md:rounded-none md:bg-transparent xl:gap-6">
            {group.projects.map((project, index) => (
              <Tile key={project.id} project={project} index={(starts[position] ?? 0) + index} />
            ))}
          </ul>
        </section>
      ))}
      {projects.length === 0 && (
        <p className="text-slate mt-10 text-lg">
          Nothing here yet. Your first project starts as a draft that only you can see.
        </p>
      )}
    </main>
  );
}
