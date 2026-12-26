"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, type MouseEvent } from "react";
import { cn } from "@/lib/utils";
import { areasOf, areaSlug } from "./areas";
import type { ProjectSummary } from "./data";
import { ProjectCard } from "./project-card";
import { useGlide } from "./use-glide";

/**
 * Every project, narrowed by area. The area lives in the address, so it can be shared and
 * survives a reload, but switching needs no request: all the projects are already here.
 */
export function ProjectGallery({ projects }: Readonly<{ projects: readonly ProjectSummary[] }>) {
  const params = useSearchParams();
  const selected = params.get("area") ?? undefined;
  const root = useRef<HTMLDivElement>(null);
  const remember = useGlide(root, selected);

  const areas = areasOf(projects);
  const tabs = [{ slug: undefined, name: "All", count: projects.length }, ...areas];
  const shown = selected
    ? projects.filter(({ area }) => area && areaSlug(area) === selected)
    : projects;
  const name = areas.find(({ slug }) => slug === selected)?.name;

  const address = (area: string | undefined) => {
    const query = new URLSearchParams(params);
    if (area) query.set("area", area);
    else query.delete("area");
    const search = query.toString();
    return search ? `/projects?${search}` : "/projects";
  };
  const choose = (event: MouseEvent, area: string | undefined) => {
    // Leave "open in a new tab" and the like to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (area === selected) return;
    remember();
    window.history.pushState(null, "", address(area));
  };

  return (
    <div ref={root}>
      {areas.length > 1 && (
        <nav aria-label="Filter by area">
          <ul className="flex flex-wrap gap-2.5">
            {tabs.map((tab) => {
              const active = tab.slug === selected;
              return (
                <li key={tab.slug ?? "all"}>
                  <Link
                    href={address(tab.slug)}
                    prefetch={false}
                    aria-current={active ? "page" : undefined}
                    onClick={(event) => {
                      choose(event, tab.slug);
                    }}
                    className={cn(
                      "relative isolate inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-semibold transition-colors duration-300 md:px-5 md:text-lg",
                      active ? "text-white" : "text-ink hover:bg-paper",
                    )}
                  >
                    {/* One dark pill, which slides to whichever area is chosen. */}
                    {active && (
                      <span
                        data-glide="pill"
                        data-glide-size=""
                        className="bg-navy absolute inset-y-0 left-0 -z-10 w-full rounded-full"
                        aria-hidden="true"
                      />
                    )}
                    {!active && (
                      <span
                        className="border-chip-edge absolute inset-0 -z-20 rounded-full border"
                        aria-hidden="true"
                      />
                    )}
                    {tab.name}
                    <span
                      className={cn(
                        "text-[0.8125rem] font-medium tabular-nums transition-colors",
                        active ? "text-mist" : "text-slate",
                      )}
                    >
                      {tab.count}
                      <span className="sr-only"> {tab.count === 1 ? "project" : "projects"}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
      {shown.length === 0 ? (
        <p role="status" className="text-slate mt-10 text-lg">
          No projects in this area yet.{" "}
          <Link
            href={address(undefined)}
            className="text-ink font-semibold underline underline-offset-4"
          >
            Show all projects
          </Link>
        </p>
      ) : (
        <>
          <p role="status" className="sr-only">
            {`Showing ${String(shown.length)} of ${String(projects.length)} projects`}
            {name && ` in ${name}`}
          </p>
          <ul
            // Every row is as tall as the tallest, so all the cards are the same size.
            className="mt-9 grid grid-cols-1 gap-6 sm:auto-rows-fr sm:grid-cols-2 lg:grid-cols-3"
            aria-labelledby="projects-title"
          >
            {shown.map((project, index) => (
              <li key={project.slug} data-glide={project.slug}>
                {/* The first row is on screen at once, so its covers should not wait. */}
                <ProjectCard project={project} eager={index < 3} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
