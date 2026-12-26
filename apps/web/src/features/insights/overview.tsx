import Link from "next/link";
import { cn } from "@/lib/utils";
import { Bars } from "./bars";
import type { System, Visits } from "./data";
import { Devices } from "./devices";
import { compare, countedDays, type Period, PERIODS, pointsOf, spanOf } from "./periods";
import { Tile, TileTitle } from "./tile";
import { UnderTheHood } from "./under-the-hood";
import { VisitChart } from "./visit-chart";
import {
  countryName,
  describeEvent,
  formatMoment,
  knowsPassword,
  pageName,
  sourceName,
} from "./wording";

function Periods({ current }: Readonly<{ current: Period }>) {
  return (
    <nav aria-label="Period" className="bg-paper ring-edge flex rounded-full p-1 ring-1 ring-inset">
      {PERIODS.map(({ days, label }) => (
        <Link
          key={days}
          href={`/admin?days=${String(days)}`}
          prefetch={false}
          replace
          scroll={false}
          aria-current={days === current.days ? "true" : undefined}
          className="text-slate hover:text-ink aria-current:bg-navy flex min-h-11 items-center rounded-full px-4 font-semibold whitespace-nowrap transition-colors duration-300 aria-current:text-white md:px-5"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

function Alerts({ alerts, now }: Readonly<{ alerts: System["alerts"]; now: Date }>) {
  if (alerts.length === 0) return null;
  return (
    <section
      aria-label="Needs your attention"
      className="bg-sand animate-rise mt-7 rounded-3xl p-6 md:px-7"
    >
      <h2 className="text-xl font-bold tracking-[-0.01em]">Was this you?</h2>
      <ul className="mt-2 grid gap-1">
        {alerts.map((alert) => (
          <li key={alert.created_at}>
            {describeEvent(alert)}
            <span className="text-slate"> ({formatMoment(alert.created_at, now)})</span>
          </li>
        ))}
      </ul>
      <p className="text-slate mt-2">
        {alerts.some(knowsPassword)
          ? "If not, someone knows your password. Change it now, under Password."
          : "If not, someone tried, but nobody got in."}
      </p>
    </section>
  );
}

/** The dashboard's first page: who came, and how the site is doing. */
export function Overview({
  visits,
  system,
  period,
  release,
  now,
}: Readonly<{
  visits: Visits;
  system: System;
  period: Period;
  release: string | undefined;
  now: Date;
}>) {
  const since = visits.counting_since;
  const change = compare(visits.visitors, visits.visitors_before, period);
  return (
    <main className="mx-auto max-w-[1320px] px-5 pt-8 md:px-10 md:pt-12 lg:pb-20 xl:px-14">
      <header className="animate-rise flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
        <h1 className="text-[2.5rem] leading-none font-extrabold tracking-[-0.04em] md:text-6xl lg:text-7xl">
          Overview
        </h1>
        <Periods current={period} />
      </header>
      <Alerts alerts={system.alerts} now={now} />
      <div className="mt-7 grid grid-cols-1 gap-4 md:mt-9 md:grid-cols-2 lg:grid-cols-6">
        <Tile
          title="Visitors"
          ground="navy"
          order={0}
          className={cn("md:col-span-2 lg:col-span-4", since && "lg:min-h-[400px]")}
        >
          <p className="relative text-[clamp(2.75rem,14vw,3.75rem)] leading-none font-bold tracking-[-0.035em] whitespace-nowrap text-white md:text-7xl">
            {visits.visitors.toLocaleString("en")}
          </p>
          <p className="relative mt-2.5 text-lg text-pretty">
            {visits.visitors === 1 ? "visitor" : "visitors"}{" "}
            {since
              ? spanOf(visits.by_day, since, period)
              : "so far. The first one starts the count."}
            {change && <>, {change}</>}
          </p>
          {since && (
            <VisitChart key={period.days} points={pointsOf(countedDays(visits.by_day, since))} />
          )}
        </Tile>
        <Tile title="Devices" ground="fog" order={1} className="md:max-lg:col-span-1 lg:col-span-2">
          <Devices devices={visits.devices} />
        </Tile>
        <Tile title="Most viewed" ground="paper" order={2} className="lg:col-span-2">
          <Bars
            title="Most viewed"
            unit="views"
            rows={visits.pages.map((page) => ({
              key: page.path,
              name: pageName(page),
              count: page.views,
            }))}
          />
        </Tile>
        <Tile title="Came from" ground="paper" order={3} className="lg:col-span-2">
          <Bars
            title="Came from"
            unit="visits"
            rows={visits.sources.map(({ name, count }) => ({
              key: name,
              name: sourceName(name),
              count,
            }))}
          />
        </Tile>
        <Tile title="Countries" ground="paper" order={4} className="lg:col-span-2">
          <Bars
            title="Countries"
            unit="visitors"
            rows={visits.countries.map(({ name, count }) => ({
              key: name,
              name: countryName(name),
              count,
            }))}
          />
        </Tile>
        <Tile
          title="Under the hood"
          ground="steel"
          order={5}
          className="md:max-lg:col-span-2 lg:col-span-4"
        >
          <UnderTheHood system={system} release={release} now={now} />
        </Tile>
        <Tile
          title="Recent activity"
          ground="paper"
          order={6}
          className="md:max-lg:col-span-2 lg:col-span-2"
        >
          <TileTitle>Recent activity</TileTitle>
          {system.events.length === 0 && <p className="text-slate relative mt-4">Nothing yet.</p>}
          <ul className="relative mt-4 grid gap-3">
            {system.events.map((event) => (
              <li
                key={event.created_at}
                className="flex flex-wrap items-baseline justify-between gap-x-4"
              >
                <span>{describeEvent(event)}</span>
                <span className="text-slate tabular-nums">
                  {formatMoment(event.created_at, now)}
                </span>
              </li>
            ))}
          </ul>
        </Tile>
      </div>
      <p className="text-slate mt-6 max-w-[70ch] text-pretty">
        Visitors are counted per day, without cookies. Someone who returns on another day counts
        again. Your own visits are left out while you are signed in.
      </p>
    </main>
  );
}
