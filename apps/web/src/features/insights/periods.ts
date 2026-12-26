import type { Schemas } from "@/lib/api/load";

export const PERIODS = [
  { days: 7, label: "7 days", before: "the 7 days before" },
  { days: 30, label: "30 days", before: "the 30 days before" },
  { days: 365, label: "12 months", before: "the year before" },
] as const;

export type Period = (typeof PERIODS)[number];
export type Days = Period["days"];

/** The period named in the address, or 30 days. */
export function periodOf(value: string | string[] | undefined): Period {
  return PERIODS.find(({ days }) => String(days) === value) ?? PERIODS[1];
}

type Day = Schemas["DayVisits"];
/** One point of the chart: a day, or a week when there are many days. */
export type Point = Readonly<{ label: string; visitors: number; views: number }>;

const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const short = (date: string) => SHORT.format(new Date(`${date}T00:00:00Z`));
const MOST_POINTS = 60;
const sum = (days: readonly Day[], key: "visitors" | "views") =>
  days.reduce((total, day) => total + day[key], 0);

export function pointsOf(days: readonly Day[]): Point[] {
  if (days.length <= MOST_POINTS) {
    return days.map(({ date, visitors, views }) => ({ label: short(date), visitors, views }));
  }
  // Whole weeks up to today. The days left over join the first week, so that nothing is lost.
  const weeks = Math.floor(days.length / 7);
  const spare = days.length % 7;
  return Array.from({ length: weeks }, (_, index) => {
    const week = days.slice(index === 0 ? 0 : spare + index * 7, spare + (index + 1) * 7);
    const [first, last] = [week[0], week.at(-1)];
    return {
      label: first && last ? `${short(first.date)} to ${short(last.date)}` : "",
      visitors: sum(week, "visitors"),
      views: sum(week, "views"),
    };
  });
}

const FEWEST_DAYS = 7;

/** Leaves out the days before counting began, which would look like days without visitors. */
export function countedDays(days: readonly Day[], since: string | null): readonly Day[] {
  if (since === null) return [];
  const start = days.findIndex(({ date }) => date >= since);
  return days.slice(Math.max(0, Math.min(start, days.length - FEWEST_DAYS)));
}

/** "in the last 30 days", or "since 17 Oct" when counting began later than that. */
export function spanOf(days: readonly Day[], since: string | null, period: Period): string {
  const [first] = days;
  return since !== null && first && since > first.date
    ? `since ${short(since)}`
    : `in the last ${period.label}`;
}

/** "38% more than the 30 days before", or nothing while there is nothing to compare with. */
export function compare(now: number, before: number | null, period: Period): string | null {
  if (before === null || before === 0) return null;
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return `as many as in ${period.before}`;
  return `${String(Math.abs(change))}% ${change > 0 ? "more" : "fewer"} than ${period.before}`;
}
