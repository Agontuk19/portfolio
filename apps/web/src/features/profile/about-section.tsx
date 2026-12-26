import { Markdown } from "@/components/markdown";
import { ScrollPath } from "@/components/scroll-path";
import { SectionHeading } from "@/components/section-heading";
import { BeyondArt, TitleRule } from "./about-art";

type Facet = Readonly<{ title: string | null; text: string }>;
type AboutParts = Readonly<{ lead: string; facets: readonly Facet[]; belief: string | null }>;

const HEADING = /^#{1,6}\s+(.+)/;

/**
 * Splits the about text into the parts the layout gives a place to: the first paragraph
 * leads, each later paragraph becomes a facet named by the heading above it, and the
 * closing quote becomes the signature line.
 */
export function aboutParts(markdown: string): AboutParts {
  const blocks = markdown
    // A heading may sit directly on top of its paragraph.
    .replace(/^(#{1,6}\s.+)$/gm, "$1\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  let lead = "";
  let title: string | null = null;
  const facets: Facet[] = [];
  const quotes: string[] = [];
  for (const block of blocks) {
    const heading = HEADING.exec(block)?.[1];
    if (heading) {
      title = heading;
    } else if (block.startsWith(">")) {
      quotes.push(block.replace(/^>\s?/gm, ""));
    } else if (!lead && !title) {
      lead = block;
    } else {
      facets.push({ title, text: block });
      title = null;
    }
  }
  return { lead, facets, belief: quotes.join(" ").trim() || null };
}

/** Stacked sheets, the top one lifting to show what lies under it. */
function LayersArt() {
  return (
    <g strokeLinejoin="round" strokeWidth="1.6">
      <path d="M50 54L80 69L50 84L20 69Z" className="fill-navy-glow stroke-rule" />
      <path d="M50 39L80 54L50 69L20 54Z" className="fill-chip stroke-steel" />
      <g className="animate-float [animation-duration:4s]">
        <path d="M50 25L80 40L50 55L20 40Z" className="fill-sand stroke-sand" />
      </g>
    </g>
  );
}

/** Small nodes circling a centre: separate efforts that feed one another. */
function OrbitArt() {
  return (
    <>
      <circle cx="50" cy="50" r="29" fill="none" className="stroke-rule" strokeDasharray="2 5" />
      <g className="animate-orbit [transform-origin:50px_50px] [animation-duration:24s]">
        <path d="M50 50L50 21M50 50L75.1 64.5M50 50L24.9 64.5" className="stroke-steel" />
        <circle cx="50" cy="21" r="5.5" className="fill-accent-bar" />
        <circle cx="75.1" cy="64.5" r="4" className="fill-steel" />
        <circle cx="24.9" cy="64.5" r="7" className="fill-fog" />
      </g>
      <circle cx="50" cy="50" r="9" className="fill-sand" />
    </>
  );
}

const ART = [LayersArt, OrbitArt] as const;

function FacetItem({ facet, index }: Readonly<{ facet: Facet; index: number }>) {
  const Art = ART[index % ART.length] ?? LayersArt;
  return (
    <li className="border-edge flex gap-5 border-t pt-7 md:gap-7">
      {/* From tablets up, the tile is exactly as tall as the writing beside it. */}
      <div className="bg-navy flex size-[72px] shrink-0 items-center rounded-2xl md:h-auto md:w-[132px] md:rounded-[1.375rem]">
        <svg viewBox="0 0 100 100" className="w-full" aria-hidden="true">
          <Art />
        </svg>
      </div>
      <div className="self-center">
        {facet.title && (
          <h3 className="text-ink text-[1.375rem] leading-tight font-bold tracking-[-0.015em]">
            {facet.title}
          </h3>
        )}
        <Markdown className="text-slate mt-2 text-[1.0625rem] leading-[1.6] text-pretty md:text-lg [&_p]:my-0 [&_p]:max-w-[58ch]">
          {facet.text}
        </Markdown>
      </div>
    </li>
  );
}

type AboutSectionProps = Readonly<{ markdown: string; name: string }>;

/**
 * Who the owner is, in their own words. The story and the signature statement sit side by
 * side as equals; the lead fills with ink as it is read, and each facet has its own small
 * drawing. The scroll line from the hero comes to rest beside the heading.
 */
export function AboutSection({ markdown, name }: AboutSectionProps) {
  const { lead, facets, belief } = aboutParts(markdown);
  return (
    <section
      id="about"
      aria-labelledby="about-title"
      // A link here lands on the heading, past the open space above it.
      className="bg-cream -scroll-mt-10 md:-scroll-mt-[130px] lg:-scroll-mt-[156px]"
    >
      <div className="relative mx-auto max-w-[1440px] px-[22px] pt-14 pb-12 md:px-10 md:pt-[150px] md:pb-12 lg:px-[50px] lg:pt-[180px] lg:pb-14">
        <ScrollPath room={150} anchor="about-title" />
        <div className="flex items-center gap-8 lg:gap-12">
          <SectionHeading id="about-title" title="About" className="shrink-0" />
          <TitleRule className="hidden flex-1 md:flex" />
        </div>
        <div className="mt-10 grid gap-10 md:mt-12 lg:grid-cols-12 lg:items-stretch lg:gap-14 xl:gap-20">
          <div className="flex flex-col lg:col-span-7">
            <Markdown className="ink-reveal text-ink max-w-[46ch] text-[1.375rem] leading-[1.4] font-semibold tracking-[-0.015em] md:text-[1.5625rem] xl:text-[1.75rem] [&_p]:my-0">
              {lead}
            </Markdown>
            {/* The list takes the rest of the height, so its last drawing ends level with the card. */}
            {facets.length > 0 && (
              <ul className="mt-9 grid flex-1 gap-7 md:mt-11">
                {facets.map((facet, index) => (
                  <FacetItem key={facet.text} facet={facet} index={index} />
                ))}
              </ul>
            )}
          </div>
          {belief && (
            <figure className="bg-navy relative flex flex-col overflow-hidden rounded-3xl p-8 md:p-10 lg:col-span-5 xl:p-12">
              {/* The hero's shapes, quietly, so the statement reads as part of the same world. */}
              <svg
                className="absolute -top-20 -right-20 h-64 w-64 lg:hidden"
                viewBox="0 0 200 200"
                aria-hidden="true"
              >
                <circle cx="100" cy="100" r="99" className="fill-navy-raised" />
                <circle
                  cx="100"
                  cy="100"
                  r="70"
                  fill="none"
                  className="stroke-line"
                  strokeWidth="1.5"
                  strokeDasharray="3 7"
                />
              </svg>
              <BeyondArt className="absolute top-0 right-0 hidden h-[260px] w-[400px] lg:block" />
              <svg className="relative h-7 w-7" viewBox="-10 -10 20 20" aria-hidden="true">
                <path
                  d="M0 -10Q1.2 -1.2 10 0Q1.2 1.2 0 10Q-1.2 1.2 -10 0Q-1.2 -1.2 0 -10Z"
                  className="fill-sand"
                />
              </svg>
              <blockquote className="relative mt-8 text-[1.375rem] leading-[1.4] font-medium text-pretty text-white md:text-[1.625rem] lg:mt-auto lg:pt-[200px] xl:text-[1.75rem]">
                {belief}
              </blockquote>
              <figcaption className="text-mist relative mt-8 flex items-center gap-4 text-base">
                <span className="bg-sand h-px w-10" aria-hidden="true" />
                {name}
              </figcaption>
            </figure>
          )}
        </div>
      </div>
    </section>
  );
}
