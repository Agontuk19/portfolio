"use server";

import { updateTag } from "next/cache";
import { tags } from "@/lib/api/cache";
import { apiCall } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/load";
import { describeFailure } from "@/lib/api/save";
import { SIGNED_OUT, type SaveOutcome } from "@/lib/api/save-result";
import { findSession } from "@/lib/auth/session";

const REFUSALS = {
  in_use: { message: "A project uses one of the skills you removed. Reload the page to see it." },
} as const;

/** Saves the whole board. The API checks the session and every name. */
export async function saveSkills(
  body: Schemas["SkillBoardInput"],
): Promise<SaveOutcome<{ board: Schemas["AdminSkillBoard"] }>> {
  const session = await findSession();
  if (!session) return SIGNED_OUT;
  try {
    const board = await apiCall("put", "/api/v1/admin/skill-board", { token: session.token, body });
    updateTag(tags.skills);
    // Projects show the names of their skills.
    updateTag(tags.projects);
    return { ok: true, board };
  } catch (error) {
    return describeFailure(error, REFUSALS);
  }
}
