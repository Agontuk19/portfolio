import { SectionHeading } from "@/components/section-heading";
import type { Contributions } from "@/lib/github/contributions";
import { CELL, layoutCalendar, TOP } from "./calendar";

const LEVEL_CLASS = [
  "fill-level-0",
  "fill-level-1",
  "fill-level-2",
  "fill-level-3",
  "fill-level-4",
] as const;
const LEGEND_CLASS = [
  "bg-level-0",
  "bg-level-1",
  "bg-level-2",
  "bg-level-3",
  "bg-level-4",
] as const;
const NUMBER = new Intl.NumberFormat("en");

function plural(count: number, one: string, many: string): string {
  return `${NUMBER.format(count)} ${count === 1 ? one : many}`;
}

function Stat({ value, label }: Readonly<{ value: number; label: string }>) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-ink text-[2.125rem] font-bold">{NUMBER.format(value)}</span>
      <span className="text-slate text-base">{label}</span>
    </div>
  );
}

export function ActivitySection({ contributions }: Readonly<{ contributions: Contributions }>) {
  const { cells, months, width, height } = layoutCalendar(contributions.days);
  const summary = `${plural(contributions.total, "contribution", "contributions")} on ${plural(contributions.activeDays, "day", "days")} in the past year`;
  return (
    <section id="github" aria-labelledby="github-title" className="bg-cream">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-10 px-[22px] pt-2.5 pb-[70px] lg:flex-row lg:items-center lg:gap-14 lg:px-[50px]">
        <SectionHeading
          id="github-title"
          title="On GitHub"
          intro="What I commit, day by day, across my public repositories."
          className="lg:w-[330px] lg:flex-none"
        />
        <div className="bg-paper flex min-w-0 flex-1 flex-col gap-[22px] rounded-[22px] px-6 pt-[30px] pb-7 shadow-[inset_0_0_0_1px_var(--color-edge)] lg:px-8">
          <div className="flex flex-wrap items-end gap-x-12 gap-y-5">
            <Stat value={contributions.total} label="contributions in the last year" />
            <Stat value={contributions.activeDays} label="active days" />
            <a
              href={`https://github.com/${contributions.login}`}
              rel="me noopener noreferrer"
              className="text-ink border-ink hover:bg-ink inline-flex items-center gap-2 rounded-full border-[1.5px] px-[18px] py-[9px] text-[1.0625rem] font-semibold transition-colors hover:text-white sm:ml-auto"
            >
              View GitHub profile
              <span aria-hidden="true">→</span>
            </a>
          </div>
          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${String(width)} ${String(height)}`}
              className="block h-auto w-full min-w-[640px]"
              role="img"
              aria-label={summary}
            >
              {months.map((month) => (
                <text
                  key={`${month.text}-${String(month.x)}`}
                  x={month.x}
                  y={TOP - 10}
                  className="fill-slate text-[13px]"
                >
                  {month.text}
                </text>
              ))}
              {(
                [
                  [1, "Mon"],
                  [3, "Wed"],
                  [5, "Fri"],
                ] as const
              ).map(([row, name]) => (
                <text
                  key={name}
                  x="0"
                  y={TOP + row * (CELL + 4) + 12}
                  className="fill-slate text-[13px]"
                >
                  {name}
                </text>
              ))}
              {cells.map((cell) => (
                <rect
                  key={cell.day.date}
                  x={cell.x}
                  y={cell.y}
                  width={CELL}
                  height={CELL}
                  rx="3.5"
                  className={LEVEL_CLASS[cell.day.level]}
                >
                  <title>{`${plural(cell.day.count, "contribution", "contributions")} on ${cell.day.date}`}</title>
                </rect>
              ))}
            </svg>
          </div>
          <div
            className="text-slate flex items-center justify-end gap-1.5 text-sm"
            aria-hidden="true"
          >
            Less
            {LEGEND_CLASS.map((level) => (
              <span key={level} className={`size-3.5 rounded-[3.5px] ${level}`} />
            ))}
            More
          </div>
        </div>
      </div>
    </section>
  );
}
