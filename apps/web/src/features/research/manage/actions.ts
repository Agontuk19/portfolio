"use server";

import { updateTag } from "next/cache";
import { tags } from "@/lib/api/cache";
import { apiCall } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/load";
import { describeFailure } from "@/lib/api/save";
import { SIGNED_OUT, type SaveOutcome } from "@/lib/api/save-result";
import { findSession } from "@/lib/auth/session";

/** Saves every study at once. The API checks the session and the fields. */
export async function saveResearch(items: Schemas["ResearchItem"][]): Promise<SaveOutcome> {
  const session = await findSession();
  if (!session) return SIGNED_OUT;
  try {
    await apiCall("put", "/api/v1/admin/research", { token: session.token, body: { items } });
  } catch (error) {
    return describeFailure(error);
  }
  updateTag(tags.profile);
  return { ok: true };
}
