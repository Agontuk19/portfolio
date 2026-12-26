import Link from "next/link";
import { climb, FlowEdge } from "@/components/flow-edge";
import { ArrowIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown";
import { SectionHeading } from "@/components/section-heading";
import { formatPeriod } from "@/lib/format";
import type { Experience } from "./data";
import { byKind, forHomePage } from "./kinds";
import { LectureHall } from "./lecture-hall";

const RIBBONS = [
  {
    path: climb(520, 170),
    className: "fill-fog [--from:9%] [--rise:0.78] [--to:46%]",
    swell: "[animation-delay:-1s] [animation-duration:9s]",
  },
  {
    path: climb(600, 164),
    className: "fill-accent-bar [--from:4%] [--rise:0.7] [--to:40%]",
    swell: "[animation-delay:-4s] [animation-duration:8s]",
  },
] as const;

export function RoleSummary({ role }: Readonly<{ role: Experience }>) {
  return (
    <li>
      <p className="text-sand inline-flex items-center gap-2.5 font-semibold">
        {!role.ended_on && (
          <span
            className="bg-sand animate-twinkle size-2 rounded-full [animation-duration:2.4s]"
            aria-hidden="true"
          />
        )}
        {formatPeriod(role.started_on, role.ended_on)}
      </p>
      <h4 className="mt-3 text-[2.25rem] leading-[1.05] font-bold tracking-[-0.03em] text-white lg:text-[2.75rem]">
        {role.role}
      </h4>
      <p className="mt-3 max-w-[34ch] text-xl leading-[1.35] font-medium text-pretty text-white lg:text-[1.375rem]">
        {role.organization_url ? (
          <a
            href={role.organization_url}
            rel="noopener noreferrer"
            className="underline underline-offset-4 hover:no-underline"
          >
            {role.organization}
          </a>
        ) : (
          role.organization
        )}
      </p>
      {role.description_markdown && (
        <Markdown className="text-cream mt-4 line-clamp-5 max-w-[46ch] text-lg leading-[1.55] text-pretty [&_a]:text-white [&_p]:my-0 [&_strong]:text-white">
          {role.description_markdown}
        </Markdown>
      )}
    </li>
  );
}

/**
 * Roles held with and for other people, on a slate between About's cream and the projects'
 * navy, so the page deepens step by step.
 */
export function ExperienceSection({
  experiences,
}: Readonly<{ experiences: readonly Experience[] }>) {
  return (
    <section
      id="experience"
      aria-labelledby="experience-title"
      className="bg-steel relative -mt-px overflow-x-clip"
    >
      <div className="bg-cream">
        <FlowEdge
          crest={climb(680, 148)}
          echo={climb(620, 126, 208)}
          ribbons={RIBBONS}
          ground="fill-steel"
          echoTone="stroke-accent-bar"
          lightTone="stroke-sand"
          className="h-[80px] -scale-x-100 md:h-[116px] lg:h-[170px]"
        />
      </div>
      {/* Overlaps the curve by a pixel, so no thin line shows along the seam. */}
      <div className="bg-steel relative -mt-px">
        <div className="mx-auto grid max-w-[1440px] gap-x-14 gap-y-0 px-[22px] pt-10 md:pb-[170px] grid-cols-1 md:grid-cols-2 md:items-center lg:items-end md:px-10 md:pt-12 lg:px-[50px] lg:pt-14 lg:pb-[244px] xl:px-[84px]">
          <div>
            <SectionHeading id="experience-title" title="Experience" tone="dark" />
            <div className="mt-9 grid grid-cols-1 gap-12 lg:mt-11">
              {byKind(forHomePage(experiences)).map((kind) => (
                <div key={kind.name}>
                  <h3 className="border-accent-bar mb-6 border-b pb-3 text-lg font-semibold text-white">
                    {kind.name}
                  </h3>
                  <ul className="grid gap-10">
                    {kind.roles.map((role) => (
                      <RoleSummary key={role.id} role={role} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            {experiences.length > 0 && (
              <Link
                href="/experience"
                className="group/more border-mist hover:bg-sand hover:text-ink hover:border-sand relative z-10 mt-8 inline-flex min-h-12 items-center rounded-full border-[1.5px] px-6 font-semibold text-white transition-colors duration-300"
              >
                View full experience
                <ArrowIcon className="ml-2 inline-block size-4 transition-transform duration-300 group-hover/more:translate-x-1" />
              </Link>
            )}
          </div>
          <LectureHall className="flow-in -mt-11 mb-2 relative left-1/2 w-[min(82vw,340px)] -translate-x-1/2 max-w-none [--late:40%] [--shift:64px] max-md:[mask-image:linear-gradient(transparent_22%,black_70%)] md:static md:m-0 md:translate-x-0 md:w-full md:max-w-[620px] md:justify-self-end" />
        </div>
      </div>
    </section>
  );
}
