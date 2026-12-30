import "server-only";

import type { Metadata } from "next";
import { loadProfile } from "./data";

/** A page's title, address and description. Without a profile, the description is left out. */
export async function pageMetadata(
  path: string,
  title: string,
  describe: (name: string) => string,
): Promise<Metadata> {
  const profile = await loadProfile();
  const name = profile.ok ? profile.value?.display_name : undefined;
  return {
    title,
    alternates: { canonical: path },
    ...(name && { description: describe(name) }),
  };
}
