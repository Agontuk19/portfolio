import Image from "next/image";
import Link from "next/link";
import { TideLink } from "@/components/desk/pills";
import { ArrowIcon } from "@/components/icons";
import { formatPeriod } from "@/lib/format";
import type { Experience } from "../data";
import { byKind } from "../kinds";

const eventCount = (count: number) => (count === 1 ? "1 event" : `${String(count)} events`);

function Row({ role, index }: Readonly<{ role: Experience; index: number }>) {
  const photos = role.events.flatMap(({ photos: [first] }) => first ?? []).slice(0, 4);
  return (
    <li className="animate-rise" style={{ animationDelay: `${String(Math.min(index, 8) * 60)}ms` }}>
      <div className="tilt-area group bg-paper relative rounded-[24px] p-5 md:p-7">
        <div className="flex items-center justify-between gap-6">
          <div className="min-w-0">
            <h3 className="text-xl leading-tight font-bold tracking-[-0.02em] text-pretty md:text-2xl">
              <Link
                href={`/admin/experience/${role.id}`}
                prefetch={false}
                className="after:absolute after:inset-0 after:content-['']"
              >
                {role.role}
              </Link>
            </h3>
            <p className="text-slate mt-1.5 text-pretty md:text-lg">{role.organization}</p>
            <p className="text-slate mt-1">
              {[
                formatPeriod(role.started_on, role.ended_on),
                role.events.length > 0 && eventCount(role.events.length),
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
          {photos.length > 0 && (
            <div className="hidden shrink-0 sm:flex" aria-hidden="true">
              {photos.map((photo) => (
                <Image
                  key={photo.id}
                  src={photo.url}
                  alt=""
                  width={photo.width}
                  height={photo.height}
                  unoptimized
                  className="ring-paper -ml-7 first:ml-0 h-16 w-24 rounded-[12px] object-cover ring-3 transition-[margin] duration-500 ease-out not-first:group-hover:-ml-3 md:h-20 md:w-30"
                />
              ))}
            </div>
          )}
          <ArrowIcon className="text-steel size-4 shrink-0 sm:hidden" />
        </div>
        <svg
          viewBox="0 0 320 14"
          preserveAspectRatio="none"
          className="stroke-navy mt-3 hidden h-3.5 w-full md:block"
          aria-hidden="true"
        >
          <path
            d="M2 9C46 1 84 2 128 7S214 13 256 7 304 3 318 5"
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            pathLength={1}
            className="trace"
          />
        </svg>
      </div>
    </li>
  );
}

/** Every role in the order visitors see them. Both kinds are named, also while one is empty. */
export function ManagedExperiences({
  experiences,
}: Readonly<{ experiences: readonly Experience[] }>) {
  const kinds = byKind(experiences);
  return (
    <main className="mx-auto max-w-[1320px] px-5 pt-8 md:px-10 md:pt-12 lg:pb-20 xl:px-14">
      <header className="animate-rise flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[2.5rem] leading-none font-extrabold tracking-[-0.04em] md:text-6xl lg:text-7xl">
          Experience
        </h1>
        <TideLink href="/admin/experience/new">New role</TideLink>
      </header>
      {["Professional", "Volunteering"].map((name) => {
        const roles = kinds.find((kind) => kind.name === name)?.roles ?? [];
        return (
          <section key={name} className="mt-9 md:mt-12">
            <h2 className="text-lg font-semibold">{name}</h2>
            {roles.length === 0 ? (
              <p className="border-steel/60 text-slate mt-3 rounded-[24px] border border-dashed p-5 md:mt-4 md:p-7">
                No roles yet, so the site leaves this part out.
              </p>
            ) : (
              <ul className="mt-3 grid gap-4 md:mt-4">
                {roles.map((role, index) => (
                  <Row key={role.id} role={role} index={index} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </main>
  );
}
