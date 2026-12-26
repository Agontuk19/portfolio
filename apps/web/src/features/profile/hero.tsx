import Image from "next/image";
import Link from "next/link";
import { DotGrid, Plus, Sparkle } from "@/components/decor";
import { ArrowIcon, ArrowUpRightIcon } from "@/components/icons";
import type { Profile } from "./data";
import { HeroScene } from "./hero-scene";
import { RotatingRoles } from "./rotating-roles";

/*
 * Depth layers, on wide screens only. HeroScene sets --mx and --my from the pointer and --sy
 * from scrolling; each layer moves by a different amount, so the portrait seems to stand in
 * front of the shapes. On smaller screens the layers stay put: there the name overlaps the
 * portrait, and moving them apart would open a seam.
 */
const NEAR =
  "lg:[translate:calc(var(--mx,0)*12px)_calc(var(--my,0)*8px_+_var(--sy,0)*0.1px)] lg:will-change-[translate]";
const FAR =
  "lg:[translate:calc(var(--mx,0)*-6px)_calc(var(--my,0)*-4px_+_var(--sy,0)*0.22px)] lg:will-change-[translate]";
const FARTHEST = "[translate:calc(var(--mx,0)*-14px)_calc(var(--my,0)*-9px)]";

/** A ring with one small light travelling round it, once every 48 seconds. */
function Orbit({ cx, cy, r }: Readonly<{ cx: number; cy: number; r: number }>) {
  return (
    <g className="animate-orbit svg-spin-origin">
      <circle cx={cx} cy={cy} r={r} fill="none" className="stroke-[#2c3648]" strokeWidth="2" />
      <circle cx={cx} cy={cy - r} r="5" className="fill-sand" />
      <circle cx={cx} cy={cy - r} r="11" className="fill-sand/15" />
    </g>
  );
}

const ARC = "M410 250A260 260 0 0 1 560 520";

/** Wide screens: the portrait stands in a large circle, framed by quieter shapes. */
function WideArt() {
  return (
    <>
      <svg
        viewBox="0 0 780 792"
        className={`absolute bottom-0 left-[calc(var(--shift)*-1)] hidden h-(--hero-h) w-auto lg:block ${FAR}`}
        aria-hidden="true"
      >
        <circle cx="410" cy="452" r="300" className="fill-navy-glow" />
        {/* A dashed ring turning slowly the other way, between the circle and the orbit. */}
        <g className="animate-orbit-back svg-spin-origin">
          <circle
            cx="410"
            cy="452"
            r="326"
            fill="none"
            className="stroke-rule/70"
            strokeWidth="1.5"
            strokeDasharray="2 14"
            strokeLinecap="round"
          />
        </g>
        <Orbit cx={410} cy={452} r={356} />
        <g className="animate-drift svg-spin-origin">
          <circle cx="690" cy="176" r="54" fill="none" className="stroke-rule" strokeWidth="2" />
        </g>
        <g className="animate-twinkle">
          <DotGrid x={60} y={150} columns={6} rows={6} />
        </g>
        <Plus x={100} y={610} />
        <Plus x={700} y={690} size={7} />
      </svg>
      <svg
        viewBox="0 0 560 792"
        className={`absolute -right-12 bottom-0 hidden h-(--hero-h) w-auto lg:block xl:right-0 ${FARTHEST}`}
        aria-hidden="true"
      >
        <path d={ARC} fill="none" className="stroke-rule" strokeWidth="2" />
        {/* Now and then a small light runs down the arc, then rests. */}
        <g className="motion-reduce:hidden">
          <circle r="3.5" className="fill-sand" opacity="0">
            <animateMotion
              dur="12s"
              repeatCount="indefinite"
              path={ARC}
              keyPoints="0;1;1"
              keyTimes="0;0.4;1"
              calcMode="linear"
            />
            <animate
              attributeName="opacity"
              dur="12s"
              repeatCount="indefinite"
              values="0;1;1;0;0"
              keyTimes="0;0.05;0.33;0.4;1"
            />
          </circle>
        </g>
        <path
          d="M400 792A190 190 0 0 1 560 600"
          fill="none"
          className="stroke-rule"
          strokeWidth="2"
        />
        <g className="animate-drift-slow">
          <circle cx="330" cy="690" r="150" className="fill-navy-shade" />
        </g>
        <g className="animate-glint svg-spin-origin">
          <Sparkle x={470} y={250} r={30} />
        </g>
        <g className="animate-twinkle [animation-delay:-3s]">
          <DotGrid x={300} y={560} columns={6} rows={4} />
        </g>
        <Plus x={530} y={700} size={8} />
      </svg>
    </>
  );
}

/** Phones and tablets: an arch, with the portrait stepping out of its top. Tablets widen it. */
function ArchArt() {
  return (
    <svg
      viewBox="0 0 400 400"
      className="absolute inset-x-0 top-0 w-full overflow-visible"
      aria-hidden="true"
    >
      {/* Centred on the arch's half circle, a little outside it. */}
      <Orbit cx={200} cy={200} r={236} />
      <g className="animate-twinkle">
        <DotGrid x={-6} y={40} columns={3} rows={4} gap={16} />
      </g>
      <g className="animate-twinkle hidden [animation-delay:-3s] md:inline">
        <DotGrid x={356} y={230} columns={3} rows={4} gap={16} />
      </g>
      <g className="animate-glint svg-spin-origin">
        <Sparkle x={372} y={70} r={16} />
      </g>
    </svg>
  );
}

/** The cream curve that carries the page into the first section. Spans the full width. */
function Wave() {
  return (
    <svg
      viewBox="0 0 1440 240"
      preserveAspectRatio="none"
      // Reaches one pixel past the hero's edge, so no thin line of navy shows along the seam.
      className="pointer-events-none absolute inset-x-0 -bottom-px h-[73px] w-full md:h-[111px] lg:h-[calc(var(--hero-h)*0.25+1px)]"
      aria-hidden="true"
    >
      <path d="M0 34C190 34 320 96 450 156C570 212 690 240 880 240H0Z" className="fill-cream" />
      <path
        d="M0 56C188 56 316 116 442 174C528 214 612 236 720 240"
        pathLength={1}
        fill="none"
        strokeDasharray="1"
        className="stroke-edge animate-draw hidden md:block"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

type HeroProps = Readonly<{ profile: Profile | null; workHref: string | null }>;

/*
 * Wide screens draw the hero's art at a design size of 792 pixels tall (--hero-h), shrunk by
 * --hs, which grows only gently with the screen so large screens do not look zoomed in, and
 * add --room above it. The shapes and the portrait are sized from
 * --hero-h and stand on the bottom edge, so they keep together.
 *
 * Three compositions share one portrait and one block of text:
 * - phones: the portrait in an arch, with the name overlapping its foot;
 * - tablets: the text centred above, the portrait rising from a wide arch into the wave;
 * - laptops and wider: the portrait in a large circle on the left, the text beside it.
 */
export function Hero({ profile, workHref }: HeroProps) {
  const portrait = profile?.portrait;
  const resume = profile?.resume?.url;
  return (
    <section
      aria-labelledby="hero-name"
      // Starts under the transparent header, so the shapes run behind it without a seam.
      className="bg-navy relative -mt-(--header-h) overflow-hidden"
    >
      <HeroScene className="relative mx-auto max-w-[1440px] pt-(--header-h) pb-[88px] [--gap:76px] [--hero-h:calc(var(--header-h)+700px*var(--hs))] [--hs:0.74] [--room:56px] [--shift:44px] md:pb-0 lg:h-[calc(var(--hero-h)+var(--room))] lg:p-0 xl:[--gap:120px] xl:[--hs:0.84] xl:[--shift:56px] min-[90rem]:[--gap:140px] min-[90rem]:[--hs:0.9] min-[90rem]:[--room:64px] 2xl:[--gap:150px] 2xl:[--hs:0.94] 2xl:[--room:72px]">
        <WideArt />

        <div className="relative flex flex-col px-5 md:px-10 lg:static lg:block lg:p-0">
          {portrait && (
            <div className="relative mx-auto mt-4 aspect-[4/5] w-[86%] max-w-[380px] md:order-2 md:mt-8 md:aspect-[5/4] md:w-[min(580px,78%)] md:max-w-none lg:static lg:m-0">
              <div
                className={`absolute inset-x-[7%] top-[16%] bottom-0 md:inset-x-[14%] md:top-[24%] lg:hidden ${FAR}`}
              >
                <div className="bg-navy-glow absolute inset-0 rounded-t-full" />
                <ArchArt />
              </div>
              <div
                className={`animate-settle absolute inset-0 lg:inset-auto lg:bottom-0 lg:left-[calc(var(--hero-h)*0.184-var(--shift))] xl:bottom-[calc(var(--hero-h)*0.05)] lg:h-[calc(var(--hero-h)*0.859)] ${NEAR}`}
              >
                <Image
                  src={portrait.url}
                  alt={portrait.alt_text}
                  width={portrait.width}
                  height={portrait.height}
                  preload
                  unoptimized
                  sizes="(min-width: 1024px) 510px, (min-width: 768px) 360px, 86vw"
                  // On large screens the portrait stands a little above the curve; its foot fades out, so
                  // the cut edge never shows where the curve is thin.
                  className="lg:animate-float mx-auto h-full w-auto max-w-none xl:mask-[linear-gradient(to_bottom,black_86%,transparent)]"
                />
                {/* Moves with the portrait, so the name can sit over its foot on phones. */}
                <div className="from-navy absolute inset-x-0 bottom-0 h-[30%] bg-linear-to-t to-transparent md:hidden" />
              </div>
            </div>
          )}

          <div className="relative z-10 -mt-12 md:order-1 md:mt-0 md:flex md:flex-col md:items-center md:pt-12 md:text-center lg:absolute lg:top-(--header-h) lg:right-6 lg:bottom-[calc(var(--hero-h)*0.06)] lg:left-[calc(var(--hero-h)*0.896-var(--shift)+var(--gap))] lg:m-0 lg:items-start lg:justify-center lg:p-0 lg:text-left xl:right-12">
            {/* Without a profile the heading only welcomes, so nothing introduces it. */}
            {profile && (
              <p className="animate-rise text-mist flex items-center gap-3.5 text-xl font-medium [animation-delay:150ms] md:text-2xl xl:text-[1.75rem]">
                <span className="bg-sand h-0.5 w-9 rounded-full xl:w-12" aria-hidden="true" />
                Hi, I’m
                <span
                  className="bg-sand hidden h-0.5 w-9 rounded-full md:block lg:hidden"
                  aria-hidden="true"
                />
              </p>
            )}
            <h1
              id="hero-name"
              className="animate-rise mt-2 text-[clamp(2.75rem,11.5vw,3.5rem)] leading-[1.02] font-bold tracking-[-0.03em] text-balance text-white [animation-delay:250ms] md:mt-3 md:text-[clamp(4rem,8.6vw,5rem)] lg:text-[min(5.2vw,4.75rem)] min-[90rem]:text-[5rem] xl:mt-4"
            >
              {profile?.display_name ?? "Welcome"}
            </h1>
            {profile && profile.roles.length > 0 && (
              <div className="animate-rise mt-5 [animation-delay:380ms] xl:mt-7">
                <RotatingRoles roles={profile.roles} />
              </div>
            )}
            {profile?.headline && (
              <p className="animate-rise mt-5 max-w-[34ch] text-[1.1875rem] leading-[1.5] text-pretty text-white/90 [animation-delay:480ms] md:max-w-[38ch] md:text-[1.375rem] lg:max-w-[40ch] lg:text-[1.3125rem] xl:mt-6 xl:text-[1.375rem]">
                {profile.headline}
              </p>
            )}
            {(workHref || resume) && (
              <div className="animate-rise mt-8 flex flex-col gap-3 [animation-delay:580ms] sm:flex-row sm:items-center sm:gap-4 xl:mt-10">
                {workHref && (
                  <Link
                    href={workHref}
                    className="group/work bg-sand text-ink hover:bg-cream inline-flex min-h-[52px] items-center justify-center rounded-full px-7 text-[1.0625rem] font-semibold shadow-[0_14px_32px_-16px_rgb(243_230_207/0.55)] transition-colors duration-300"
                  >
                    Explore My Work
                    <ArrowIcon className="ml-2.5 inline-block size-4 transition-transform duration-300 ease-(--ease-out-soft) group-hover/work:translate-x-1.5" />
                  </Link>
                )}
                {resume && (
                  <a
                    href={resume}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group/resume border-rule hover:border-sand hover:text-sand inline-flex min-h-[52px] items-center justify-center rounded-full border-[1.5px] px-7 text-[1.0625rem] font-semibold text-white transition-colors duration-300"
                  >
                    View Resume
                    <ArrowUpRightIcon className="ml-2 inline-block size-4 transition-transform duration-300 ease-(--ease-out-soft) group-hover/resume:translate-x-0.5 group-hover/resume:-translate-y-0.5" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </HeroScene>
      <Wave />
    </section>
  );
}
