import { connection } from "next/server";
import { ServiceStatus } from "@/components/service-status";
import { ApiError, apiGet } from "@/lib/api/client";

async function isBackendReady(): Promise<boolean> {
  try {
    await apiGet("/health/ready");
    return true;
  } catch (error) {
    if (error instanceof ApiError) return false;
    throw error;
  }
}

/** Placeholder that proves the path from browser to database. Replaced in Phase 3. */
export default async function HomePage() {
  await connection();
  const available = await isBackendReady();

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-8">
      <h1 className="text-3xl font-semibold">Portfolio</h1>
      <p>This site is under construction.</p>
      <ServiceStatus available={available} />
    </main>
  );
}
