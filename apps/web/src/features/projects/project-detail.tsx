import Image from "next/image";
import { PageEnd } from "@/components/page-end";
import { Markdown } from "@/components/markdown";
import { ArrowIcon } from "@/components/icons";
import type { ProjectDetail as Project } from "./data";
import { formatPeriod } from "@/lib/format";
import { SkillChips } from "./skill-chips";

export function ProjectDetail({ project }: Readonly<{ project: Project }>) {
  const period = formatPeriod(project.started_on, project.ended_on);
  const links = [
    project.repository_url && { href: project.repository_url, label: "Source code" },
    project.demo_url && { href: project.demo_url, label: "Live demo" },
  ].filter((link) => !!link);

  return (
    <article>
      <header className="bg-navy text-white">
        <div className="mx-auto max-w-[1100px] px-[22px] pt-10 pb-14 lg:px-[50px] lg:pt-16">
          <h1 className="text-5xl leading-[1.02] font-extrabold tracking-[-0.03em] lg:text-[4.25rem]">
            {project.title}
          </h1>
          <p className="text-mist mt-5 max-w-[720px] text-xl leading-[1.45] lg:text-[1.5rem]">
            {project.summary}
          </p>
          {(project.role || period) && (
            <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-4">
              {project.role && (
                <div>
                  <dt className="text-haze text-sm font-semibold">Role</dt>
                  <dd className="mt-1 text-lg">{project.role}</dd>
                </div>
              )}
              {period && (
                <div>
                  <dt className="text-haze text-sm font-semibold">When</dt>
                  <dd className="mt-1 text-lg">{period}</dd>
                </div>
              )}
            </dl>
          )}
          {links.length > 0 && (
            <ul className="mt-8 flex flex-wrap gap-4">
              {links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    rel="noopener noreferrer"
                    className="bg-sand text-ink hover:bg-cream inline-flex min-h-12 items-center rounded-full px-6 font-semibold transition-colors"
                  >
                    {link.label}
                    <ArrowIcon />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-9">
            <SkillChips skills={project.skills} tone="dark" />
          </div>
        </div>
      </header>

      {(project.cover || project.body_markdown) && (
        <div className="bg-cream">
          <div className="mx-auto max-w-[1100px] px-[22px] py-12 lg:px-[50px] lg:py-16">
            {project.cover && (
              <Image
                src={project.cover.url}
                alt={project.cover.alt_text}
                width={project.cover.width}
                height={project.cover.height}
                unoptimized
                preload
                className="mb-12 h-auto w-full rounded-[22px]"
              />
            )}
            {project.body_markdown && (
              <Markdown className="text-ink max-w-[72ch] text-lg leading-[1.7]">
                {project.body_markdown}
              </Markdown>
            )}
          </div>
          <PageEnd />
        </div>
      )}
    </article>
  );
}
