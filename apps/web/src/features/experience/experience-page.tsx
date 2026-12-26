import { climb, FlowEdge } from "@/components/flow-edge";
import { Markdown } from "@/components/markdown";
import { PageEnd } from "@/components/page-end";
import { SectionHeading } from "@/components/section-heading";
import { formatDays, formatPeriod } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Experience, ExperienceEvent } from "./data";
import { EventTiles } from "./event-tiles";
import { byKind } from "./kinds";

const RIBBONS = [
  {
    path: climb(520, 170),
    className: "fill-accent-bar [--from:0%] [--rise:0.78] [--to:20%]",
    swell: "[animation-delay:-1s] [animation-duration:9s]",
  },
  {
    path: climb(600, 164),
    className: "fill-fog [--from:0%] [--rise:0.7] [--to:18%]",
    swell: "[animation-delay:-4s] [animation-duration:8s]",
  },
] as const;

function EventDetails({ event }: Readonly<{ event: ExperienceEvent }>) {
  const facts = [formatDays(event.started_on, event.ended_on), event.venue].filter(Boolean);
  return (
    <div>
      {facts.length > 0 && <p className="text-steel font-semibold">{facts.join(", ")}</p>}
      {event.description_markdown && (
        <Markdown className="text-ink mt-1.5 max-w-[68ch] text-[1.0625rem] leading-[1.55] text-pretty [&_p]:my-0 [&_p+p]:mt-3">
          {event.description_markdown}
        </Markdown>
      )}
    </div>
  );
}

export function RoleCard({ role, minor }: Readonly<{ role: Experience; minor: boolean }>) {
  return (
    <li className="bg-paper border-edge rounded-[22px] border p-5 md:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3
          className={cn(
            "text-ink font-bold tracking-[-0.02em]",
            minor ? "text-2xl" : "text-[1.75rem] leading-tight lg:text-[2.125rem]",
          )}
        >
          {role.role}
        </h3>
        <p className="text-steel font-semibold">{formatPeriod(role.started_on, role.ended_on)}</p>
      </div>
      <p className="text-slate mt-1 text-lg leading-snug font-medium text-pretty">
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
        {role.location && `, ${role.location}`}
      </p>
      {role.description_markdown && (
        <Markdown
          className={cn(
            "text-ink mt-3 max-w-[72ch] leading-[1.55] text-pretty [&_p]:my-0 [&_p+p]:mt-3 [&_ul]:my-2",
            minor ? "text-[1.0625rem]" : "text-lg",
          )}
        >
          {role.description_markdown}
        </Markdown>
      )}
      {role.events.length > 0 && (
        <div className="-mx-1.5 mt-5 -mb-1.5">
          <EventTiles
            tiles={role.events.map((event) => ({
              title: event.title,
              // The month stays with its year when the note wraps.
              note: [
                event.format,
                formatPeriod(event.started_on, event.started_on)?.replaceAll(" ", "\u00a0"),
              ]
                .filter(Boolean)
                .join(", "),
              photos: event.photos,
              details: <EventDetails event={event} />,
            }))}
          />
        </div>
      )}
    </li>
  );
}

/** Every role, one block each: paid work first and larger, then volunteering. */
export function ExperiencePage({ experiences }: Readonly<{ experiences: readonly Experience[] }>) {
  return (
    <>
      <header className="bg-steel overflow-x-clip">
        <div className="mx-auto max-w-[1240px] px-[22px] pt-10 md:px-10 lg:pt-12">
          <SectionHeading level={1} id="experience-title" title="Experience" tone="dark" />
        </div>
        <FlowEdge
          crest={climb(680, 148)}
          echo={climb(620, 126, 208)}
          ribbons={RIBBONS}
          ground="fill-cream"
          echoTone="stroke-fog"
          lightTone="stroke-sand"
          className="h-[64px] md:-mt-4 md:h-[90px] lg:-mt-8 lg:h-[124px]"
        />
      </header>
      <div className="bg-cream relative -mt-px">
        <div className="mx-auto max-w-[1240px] px-[22px] pt-6 pb-14 md:px-10 lg:pt-8 lg:pb-16">
          {experiences.length === 0 ? (
            <p role="status" className="text-slate text-lg">
              No roles are listed yet.
            </p>
          ) : (
            <div className="grid gap-10 lg:gap-12">
              {byKind(experiences).map((kind) => (
                <section
                  key={kind.name}
                  aria-labelledby={`kind-${kind.name.toLowerCase()}`}
                  className="grid grid-cols-1 gap-x-10 gap-y-4 lg:grid-cols-[180px_minmax(0,1fr)]"
                >
                  <h2
                    id={`kind-${kind.name.toLowerCase()}`}
                    className="text-ink text-xl font-semibold lg:pt-7"
                  >
                    {kind.name}
                  </h2>
                  <ul className="grid grid-cols-1 gap-4">
                    {kind.roles.map((role) => (
                      <RoleCard key={role.id} role={role} minor={kind.name === "Volunteering"} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
        <PageEnd />
      </div>
    </>
  );
}
