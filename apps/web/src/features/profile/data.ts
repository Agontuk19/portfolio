import "server-only";

import { cache } from "react";
import { cachedRead, tags } from "@/lib/api/cache";
import { apiGet, isNotFound } from "@/lib/api/client";
import { load, type Loaded, type Schemas } from "@/lib/api/load";

export type Profile = Schemas["Profile"];

/**
 * The owner's profile, or null before it is first saved. "Not saved yet" is cached like
 * any other answer, so visits before then do not wake the database.
 */
export const loadProfile = cache((): Promise<Loaded<Profile | null>> =>
  load("The profile", () =>
    cachedRead(["profile"], tags.profile, async () => {
      try {
        return await apiGet("/api/v1/profile");
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    }),
  ),
);
