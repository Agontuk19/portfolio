"use client";

import { PointerLight } from "@/components/pointer-light";
import { useLean } from "@/lib/use-lean";
import { cn } from "@/lib/utils";
import type { SkillGroup } from "./data";
import { SkillArt } from "./skill-art";

/** The main skill set leads: the first card is the largest and darkest. */
const LOOKS = {
  navy: {
    card: "bg-navy text-white [--line:var(--color-steel)] [--fill:var(--color-rule)] [--spark:var(--color-sand)]",
    chip: "bg-chip text-white",
    light: "dark",
  },
  fog: {
    card: "bg-fog text-ink [--line:var(--color-haze)] [--fill:var(--color-accent-bar)] [--spark:var(--color-navy)]",
    chip: "bg-paper text-ink",
    light: "light",
  },
  paper: {
    card: "bg-paper text-ink ring-edge ring-1 ring-inset [--line:var(--color-accent-bar)] [--fill:var(--color-fog)] [--spark:var(--color-navy)]",
    chip: "border-chip-edge text-ink border bg-white",
    light: "light",
  },
} as const;

/** One skill category. With a mouse, a light follows and the drawing leans a little. */
export function SkillCard({
  group,
  index,
  className,
}: Readonly<{ group: SkillGroup; index: number; className?: string }>) {
  const { stage, follow, leave } = useLean<HTMLLIElement>();
  const look = LOOKS[index === 0 ? "navy" : index === 1 ? "fog" : "paper"];
  const lead = index < 2;
  return (
    <li
      ref={stage}
      onPointerMove={follow}
      onPointerLeave={leave}
      className={cn(
        "group/stage relative flex flex-col overflow-hidden rounded-3xl p-6 [--px:0.5] [--py:0.5] md:p-7",
        look.card,
        className,
      )}
    >
      <PointerLight tone={look.light} />
      <div
        className={cn(
          "relative flex items-start justify-between gap-4",
          // Three narrow cards in a row on a tablet: the drawing goes above the name.
          !lead && "md:max-lg:flex-col-reverse",
        )}
      >
        <h3
          className={cn(
            // The drawing gets smaller before a word of the name is broken.
            "flex-1 font-bold tracking-[-0.02em] text-balance wrap-break-word",
            !lead && "md:max-lg:flex-none md:max-lg:max-w-full",
            lead
              ? "text-[1.5rem] leading-[1.15] lg:text-[1.875rem] lg:leading-[1.12]"
              : "text-[1.375rem] leading-[1.15]",
          )}
        >
          {group.category}
        </h3>
        <SkillArt
          index={index}
          className={cn(
            "-mt-1 min-w-0 transition-transform duration-300 ease-out motion-safe:group-data-near/stage:transform-[translate(calc((var(--px)-0.5)*16px),calc((var(--py)-0.5)*12px))]",
            lead ? "w-[116px] lg:w-[190px]" : "w-[108px]",
          )}
        />
      </div>
      <ul
        className="relative mt-auto flex flex-wrap gap-2 pt-7"
        aria-label={`${group.category} skills`}
      >
        {group.skills.map((skill) => (
          <li
            key={skill.slug}
            className={cn(
              "rounded-full px-4 py-2 font-medium",
              lead && "lg:text-[1.0625rem]",
              look.chip,
            )}
          >
            {skill.name}
          </li>
        ))}
      </ul>
    </li>
  );
}
