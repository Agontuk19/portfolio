import "server-only";

import { unstable_cache } from "next/cache";
import { readRelease } from "@/lib/env";

// Entries outlive a deployment. Keying them by release means a new version never reads data
// shaped for an older one.
const RELEASE = readRelease() ?? "local";

/** Public content is cached for a day, so the database can sleep between visits. */
export const PUBLIC_CACHE_SECONDS = 86_400;

/** Cache tags. Phase 4 revalidates them when the owner changes content. */
export const tags = {
  profile: "profile",
  projects: "projects",
  skills: "skills",
  experiences: "experiences",
  github: "github",
} as const;

/**
 * Caches a whole read for a day under a stable key.
 *
 * `fetch` caching would include request headers in its key. The identity token in them is
 * short-lived and replaced regularly, so every new token would miss. Errors are never cached.
 * Each release starts with an empty cache, so the database wakes once after a deployment.
 */
export function cachedRead<T>(
  key: readonly string[],
  tag: string,
  read: () => Promise<T>,
): Promise<T> {
  return unstable_cache(read, [RELEASE, ...key], {
    revalidate: PUBLIC_CACHE_SECONDS,
    tags: [tag],
  })();
}
