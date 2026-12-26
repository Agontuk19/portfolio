import type { ReactNode } from "react";
import { formatBytes } from "@/lib/format";
import { Meter } from "./bars";
import type { System } from "./data";
import { TileTitle } from "./tile";
import { formatMoment, formatMs } from "./wording";

// What the free plans of Neon and Vercel Blob include (ADR-0018).
const INCLUDED_BYTES = 1_000_000_000;
// An export is due every week.
const EXPORT_DUE_MS = 7 * 24 * 60 * 60 * 1000;
// The cleanup runs daily, so two days without one means that it stopped.
const LATE_MS = 2 * 24 * 60 * 60 * 1000;

function Fact({ name, children }: Readonly<{ name: string; children: ReactNode }>) {
  return (
    <div className="min-w-0">
      <dt className="text-white/85">{name}</dt>
      <dd className="mt-0.5 text-lg leading-snug font-semibold">{children}</dd>
    </div>
  );
}

function Storage({ name, used }: Readonly<{ name: string; used: number }>) {
  return (
    <Fact name={name}>
      {formatBytes(used)} <span className="font-normal">of 1 GB</span>
      <Meter share={used / INCLUDED_BYTES} />
    </Fact>
  );
}

/** How the machinery behind the site is doing. */
export function UnderTheHood({
  system,
  release,
  now,
}: Readonly<{ system: System; release: string | undefined; now: Date }>) {
  const cleaned = system.last_maintenance_at;
  const exported = system.last_export_at;
  const isExportDue =
    exported === null || now.getTime() - new Date(exported).getTime() > EXPORT_DUE_MS;
  const isLate = cleaned !== null && now.getTime() - new Date(cleaned).getTime() > LATE_MS;
  return (
    <>
      <TileTitle>Under the hood</TileTitle>
      <dl className="relative mt-5 grid grid-cols-2 gap-x-5 gap-y-6 md:gap-x-8 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none xl:grid-rows-2">
        <Fact name="API answers in">{formatMs(system.apiMs)}</Fact>
        <Fact name="Database answers in">{formatMs(system.database_ms)}</Fact>
        <Storage name="Database" used={system.database_bytes} />
        <Storage name="Images" used={system.media_bytes} />
        <Fact name="Daily cleanup">
          {cleaned ? formatMoment(cleaned, now) : "Not run yet"}
          {isLate && <span className="block text-base font-normal">Late. Check Vercel cron.</span>}
        </Fact>
        <Fact name="Last backup">
          {exported ? formatMoment(exported, now) : "None yet"}
          {isExportDue && <span className="block text-base font-normal">Time for a new one.</span>}
        </Fact>
        <Fact name="Release">{release ? release.slice(0, 7) : "Local copy"}</Fact>
      </dl>
    </>
  );
}
