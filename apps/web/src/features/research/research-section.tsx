import { FlowEdge } from "@/components/flow-edge";
import { ScrollPath } from "@/components/scroll-path";
import { SectionHeading } from "@/components/section-heading";
import type { Schemas } from "@/lib/api/load";
import { LeafLens } from "./leaf-lens";
import { splitTitle } from "./title";

type ResearchWork = Schemas["ResearchWork"];

const RIBBONS = [
  {
    path: "M1440 22C1140 160 930 92 640 116C390 136 260 206 0 206",
    className: "fill-mist [--from:9%] [--rise:0.92] [--to:46%]",
    swell: "[animation-delay:-2s] [animation-duration:9s]",
  },
  {
    path: "M1440 30C1130 170 920 102 640 124C380 143 260 214 0 214",
    className: "fill-edge [--from:4%] [--rise:0.78] [--to:40%]",
    swell: "[animation-delay:-4s] [animation-duration:7s]",
  },
] as const;

/** One study as a small plate: the specimen on one side, its label on the other. */
export function ResearchCard({ work }: Readonly<{ work: ResearchWork }>) {
  const { name, topic } = splitTitle(work.title);
  return (
    <li className="flow-in bg-paper relative z-10 grid [--late:34%] [--shift:56px] rounded-3xl p-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="bg-navy grid place-items-center overflow-hidden rounded-2xl p-4">
        <LeafLens className="w-full max-w-[230px] sm:max-w-[290px]" />
      </div>
      <div className="flex flex-col items-start justify-center px-4 pt-6 pb-5 sm:px-8 sm:py-5 xl:px-11">
        <p className="text-slate inline-flex items-center gap-2.5 font-semibold">
          <span className="bg-steel animate-twinkle size-2 rounded-full [animation-duration:2.4s]" />
          {work.status}
        </p>
        <h3 className="text-ink mt-3">
          <span className="block text-[2rem] leading-none font-bold tracking-[-0.03em] xl:text-[2.5rem]">
            {name}
            {topic && <span className="sr-only">: </span>}
          </span>
          {topic && (
            <span className="text-slate mt-3 block max-w-[30ch] text-lg leading-[1.4] text-pretty xl:text-[1.25rem]">
              {topic}
            </span>
          )}
        </h3>
      </div>
    </li>
  );
}

/**
 * Research that is still under way, by title only: a quiet strip on its own blue-grey between
 * the projects and the skills.
 */
export function ResearchSection({ works }: Readonly<{ works: readonly ResearchWork[] }>) {
  return (
    <section
      id="research"
      aria-labelledby="research-title"
      // A link here lands on the heading, past the open space above it.
      className="bg-fog relative -mt-px -scroll-mt-10 overflow-x-clip md:-scroll-mt-14 lg:-scroll-mt-[72px]"
    >
      <div className="mx-auto grid max-w-[1440px] gap-9 px-[22px] pt-16 pb-10 md:px-10 md:pt-20 md:pb-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:gap-12 lg:px-[50px] lg:pt-24 lg:pb-14 xl:px-[84px]">
        <SectionHeading
          id="research-title"
          title="Research Works"
          intro="What I’m studying now. The details will follow once the work is published."
          className="lg:max-w-[22rem]"
        />
        <ul className="grid max-w-[760px] gap-5 lg:w-full lg:justify-self-end">
          {works.map((work) => (
            <ResearchCard key={work.title} work={work} />
          ))}
        </ul>
      </div>
      <div className="relative top-px">
        <FlowEdge
          crest="M1440 40C1130 176 920 112 640 132C380 150 260 222 0 222"
          echo="M1440 14C1150 140 930 84 650 102C400 118 260 190 0 190"
          ribbons={RIBBONS}
          ground="fill-cream"
          echoTone="stroke-steel"
          lightTone="stroke-steel"
          className="h-16 md:h-24 lg:h-[140px]"
        />
      </div>
      {/* One line leaves the projects' curve, passes behind the study and comes to rest at the
          skills, so the three sections read as one movement. */}
      <ScrollPath course="thread" anchor="skills-title" />
    </section>
  );
}
