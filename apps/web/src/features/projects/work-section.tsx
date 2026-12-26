import Image from "next/image";
import Link from "next/link";
import { climb, FlowEdge } from "@/components/flow-edge";
import { ArrowIcon, ArrowUpRightIcon } from "@/components/icons";
import { SectionHeading } from "@/components/section-heading";
import { cn } from "@/lib/utils";
import type { ProjectSummary } from "./data";
import { CoverPlaceholder } from "./project-card";
import { ShowcaseFrame } from "./showcase-frame";
import { SkillChips } from "./skill-chips";

const SHOWN_SKILLS = 5;

/** One project, told across the full width. Every second one is mirrored. */
function Showcase({ project, mirrored }: Readonly<{ project: ProjectSummary; mirrored: boolean }>) {
  const cover = project.cover;
  return (
    <ShowcaseFrame
      href={`/projects/${project.slug}`}
      mirrored={mirrored}
      picture={
        cover ? (
          <Image
            src={cover.url}
            alt={cover.alt_text}
            width={cover.width}
            height={cover.height}
            unoptimized
            className="aspect-[318/150] w-full object-cover"
          />
        ) : (
          <CoverPlaceholder />
        )
      }
    >
      <h3 className="text-[1.75rem] leading-[1.12] font-bold tracking-[-0.02em] text-balance text-white md:text-[2.125rem]">
        {/* The whole project is the link's target area; the links below sit above it. */}
        <Link
          href={`/projects/${project.slug}`}
          className="after:absolute after:inset-0 after:content-['']"
        >
          {project.title}
        </Link>
      </h3>
      {/* One line under the whole title, so it never runs between two lines of it. */}
      <div
        className="bg-sand mt-4 h-0.5 w-20 origin-left scale-x-0 rounded-full transition-transform duration-500 ease-out group-focus-within:scale-x-100 group-hover:scale-x-100 motion-reduce:transition-none"
        aria-hidden="true"
      />
      <p className="text-fog mt-4 line-clamp-6 text-lg leading-[1.55] text-pretty">
        {project.summary}
      </p>
      <div className="relative z-10 mt-6 w-fit">
        <SkillChips skills={project.skills.slice(0, SHOWN_SKILLS)} tone="dark" />
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-3 font-semibold">
        {/* Says what the title link does, so it is not repeated to screen readers. */}
        <span className="text-sand" aria-hidden="true">
          Read the case study
          <ArrowIcon className="ml-2 inline-block size-4 align-[-2px] transition-transform group-hover:translate-x-1" />
        </span>
        {project.repository_url && (
          <a
            href={project.repository_url}
            rel="noopener noreferrer"
            className="text-mist relative z-10 transition-colors hover:text-white"
          >
            Code<span className="sr-only"> for {project.title}</span>
            <ArrowUpRightIcon />
          </a>
        )}
      </div>
    </ShowcaseFrame>
  );
}

/**
 * Two slim ribbons open out behind the crest on the right. On the left they sit just under
 * it, so there the curve is a single clean edge.
 */
const RIBBONS = [
  {
    path: climb(400, 178),
    className: "fill-accent-bar [--from:9%] [--rise:0.74] [--to:46%]",
    swell: "[animation-delay:-2s] [animation-duration:9s]",
  },
  {
    path: climb(480, 173),
    className: "fill-steel [--from:4%] [--rise:0.68] [--to:40%]",
    swell: "[animation-delay:-4s] [animation-duration:7s]",
  },
] as const;

/** The same ribbons in the other direction, on the way out. */
const RIBBONS_OUT = [
  {
    path: climb(470, 206),
    className: "fill-rule [--from:9%] [--rise:0.8] [--to:46%]",
    swell: "[animation-delay:-3s] [animation-duration:8s]",
  },
  {
    path: climb(560, 200),
    className: "fill-steel [--from:4%] [--rise:0.71] [--to:40%]",
    swell: "[animation-delay:-5s] [animation-duration:10s]",
  },
] as const;

/** The ground of the section that follows. */
type Ground = "cream" | "fog";

/** Over the slate of Experience the ribbons deepen towards navy instead of lightening. */
const RIBBONS_FROM_STEEL = [
  { ...RIBBONS[0], className: "fill-rule [--from:9%] [--rise:0.74] [--to:46%]" },
  { ...RIBBONS[1], className: "fill-chip [--from:4%] [--rise:0.68] [--to:40%]" },
] as const;

type WorkSectionProps = Readonly<{
  projects: readonly ProjectSummary[];
  from: "cream" | "steel";
  into: Ground;
}>;

/** Featured projects on the home page, on navy so they stand apart from the cream around them. */
export function WorkSection({ projects, from, into }: WorkSectionProps) {
  return (
    <section
      id="work"
      aria-labelledby="work-title"
      // Clip, not hidden: a scroll container here would stop the curves following the page.
      className={cn(
        "relative -mt-px overflow-x-clip -scroll-mt-[119px] md:-scroll-mt-[165px] lg:-scroll-mt-[243px]",
        // From Experience the curve rises over that section, whose drawing sinks behind it.
        from === "steel" ? "-mt-[88px] md:-mt-[130px] lg:-mt-[196px]" : "bg-cream",
      )}
    >
      {/* The way in from the section above. The echo's lowest point is higher than the crest's, so it
          floats clear all the way across. */}
      <FlowEdge
        crest={climb(560, 156)}
        echo={climb(500, 134, 212)}
        ribbons={from === "steel" ? RIBBONS_FROM_STEEL : RIBBONS}
        ground="fill-navy"
        echoTone="stroke-accent-bar"
        lightTone="stroke-sand"
        className="h-[88px] md:h-[130px] lg:h-[196px]"
      />
      {/* Overlaps the curves by a pixel, so no thin line shows along the seam. */}
      <div className="bg-navy relative -mt-px">
        <div className="mx-auto max-w-[1440px] px-[22px] pt-12 pb-10 md:px-14 md:pt-14 lg:px-[84px] lg:pt-[72px] lg:pb-12">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            <SectionHeading
              id="work-title"
              title="Projects"
              tone="dark"
              intro="Systems I built and tested, with what works and what still needs fixing."
            />
            <Link
              href="/projects"
              className="group/all border-steel hover:border-sand hover:bg-sand hover:text-ink inline-flex items-center gap-3 rounded-full border px-6 py-3 font-semibold text-white transition-colors duration-300"
            >
              View all projects
              <ArrowIcon className="size-4 transition-transform duration-300 group-hover/all:translate-x-1" />
            </Link>
          </div>
          <div className="mt-12 grid grid-cols-1 gap-16 lg:mt-16 lg:gap-24">
            {projects.map((project, index) => (
              <Showcase key={project.slug} project={project} mirrored={index % 2 === 1} />
            ))}
          </div>
        </div>
        {/* Overlaps what follows by a pixel, so no thin line shows along the seam. */}
        <div className="relative top-px">
          <FlowEdge
            crest={climb(640, 190)}
            echo={climb(600, 168, 214)}
            ribbons={RIBBONS_OUT}
            ground={into === "fog" ? "fill-fog" : "fill-cream"}
            echoTone="stroke-steel"
            lightTone="stroke-navy"
            className="h-[84px] -scale-x-100 md:h-[126px] lg:h-[190px]"
          />
        </div>
      </div>
    </section>
  );
}
