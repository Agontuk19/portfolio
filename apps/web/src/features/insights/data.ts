import "server-only";

import { apiCall, apiGet } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/load";
import type { Days } from "./periods";

export type Visits = Schemas["VisitStatistics"];
export type System = Schemas["SystemInfo"] & Readonly<{ apiMs: number }>;

// Reads for the owner are never cached, so that they are always current.

export async function readVisits(token: string, days: Days): Promise<Visits> {
  return apiCall("get", "/api/v1/admin/visits", { token, query: { days } });
}

/** Also measures how long the API takes to answer at all. */
export async function readSystem(token: string): Promise<System> {
  const system = await apiCall("get", "/api/v1/admin/system", { token });
  const started = performance.now();
  await apiGet("/health/live");
  return { ...system, apiMs: performance.now() - started };
}
