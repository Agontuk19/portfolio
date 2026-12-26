import "server-only";

import { cache } from "react";
import { cachedRead, tags } from "@/lib/api/cache";
import { apiGet } from "@/lib/api/client";
import { load, type Loaded, type Schemas } from "@/lib/api/load";

export type Experience = Schemas["Experience"];
export type ExperienceEvent = Schemas["ExperienceEvent"];

export const loadExperiences = cache((): Promise<Loaded<Experience[]>> =>
  load("Experience", () =>
    cachedRead(
      ["experiences"],
      tags.experiences,
      async () => (await apiGet("/api/v1/experiences")).items,
    ),
  ),
);
