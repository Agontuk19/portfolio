import type { Metadata } from "next";
import { readSystem, readVisits } from "@/features/insights/data";
import { Overview } from "@/features/insights/overview";
import { periodOf } from "@/features/insights/periods";
import { requireSession } from "@/lib/auth/session";
import { readRelease } from "@/lib/env";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage({
  searchParams,
}: Readonly<{ searchParams: SearchParams }>) {
  const { token } = await requireSession();
  const period = periodOf((await searchParams).days);
  const [visits, system] = await Promise.all([readVisits(token, period.days), readSystem(token)]);
  return (
    <Overview
      visits={visits}
      system={system}
      period={period}
      release={readRelease()}
      now={new Date()}
    />
  );
}
