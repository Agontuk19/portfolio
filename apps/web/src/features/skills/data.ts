import "server-only";

import { cache } from "react";
import { cachedRead, tags } from "@/lib/api/cache";
import { apiGet } from "@/lib/api/client";
import { load, type Loaded, type Schemas } from "@/lib/api/load";

export type SkillGroup = Schemas["SkillGroup"];

export const loadSkillGroups = cache((): Promise<Loaded<SkillGroup[]>> =>
  load("Skills", () =>
    cachedRead(["skills"], tags.skills, async () => (await apiGet("/api/v1/skills")).items),
  ),
);
