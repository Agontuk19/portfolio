import Link from "next/link";
import { ArrowIcon } from "@/components/icons";
import { SectionHeading } from "@/components/section-heading";
import { cn } from "@/lib/utils";
import type { SkillGroup } from "./data";
import { SkillCard } from "./skill-card";

/**
 * Wide enough for each category's tools: two leading cards, then three equal ones. Each row
 * arrives as a wave, every card from a little further down than the one before it.
 */
const SPANS = [
  "md:col-span-6 lg:col-span-7 [--late:30%] [--shift:36px]",
  "md:col-span-6 lg:col-span-5 [--late:36%] [--shift:84px]",
  "md:col-span-2 lg:col-span-4 [--late:28%] [--shift:28px]",
  "md:col-span-2 lg:col-span-4 [--late:33%] [--shift:64px]",
  "md:col-span-2 lg:col-span-4 [--late:38%] [--shift:100px]",
] as const;

/** One card for each category. The dashboard previews this. */
export function SkillGrid({ groups }: Readonly<{ groups: readonly SkillGroup[] }>) {
  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-6 lg:grid-cols-12 lg:gap-5">
      {groups.map((group, index) => (
        <SkillCard
          key={group.category}
          group={group}
          index={index}
          className={cn("flow-in", SPANS[index] ?? SPANS[4])}
        />
      ))}
    </ul>
  );
}

/** The skills on the home page. How they connect to the projects is on the Skills page. */
export function ArsenalSection({ groups }: Readonly<{ groups: readonly SkillGroup[] }>) {
  return (
    <section id="skills" aria-labelledby="skills-title" className="bg-cream">
      <div className="mx-auto max-w-[1440px] px-[22px] pt-14 pb-20 md:px-10 md:pt-16 lg:px-[50px] lg:pt-20 lg:pb-28">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <SectionHeading
            id="skills-title"
            title="Tech Arsenal"
            intro="The tools I use to train, adapt and ship AI systems, and to build the interfaces around them."
          />
          <Link
            href="/skills"
            className="group/all border-steel text-ink hover:border-navy hover:bg-navy inline-flex items-center gap-3 rounded-full border px-6 py-3 font-semibold transition-colors duration-300 hover:text-white"
          >
            See where I use them
            <ArrowIcon className="size-4 transition-transform duration-300 group-hover/all:translate-x-1" />
          </Link>
        </div>
        <div className="mt-10 lg:mt-12">
          <SkillGrid groups={groups} />
        </div>
      </div>
    </section>
  );
}
