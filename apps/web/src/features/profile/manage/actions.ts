"use server";

import { updateTag } from "next/cache";
import { tags } from "@/lib/api/cache";
import { apiCall } from "@/lib/api/client";
import { describeFailure } from "@/lib/api/save";
import { SIGNED_OUT, type SaveOutcome } from "@/lib/api/save-result";
import { findSession } from "@/lib/auth/session";

/** Saves the about text. The API checks the session and the text. */
export async function saveAbout(markdown: string): Promise<SaveOutcome> {
  const session = await findSession();
  if (!session) return SIGNED_OUT;
  try {
    await apiCall("put", "/api/v1/admin/about", {
      token: session.token,
      body: { about_markdown: markdown },
    });
  } catch (error) {
    return describeFailure(error);
  }
  updateTag(tags.profile);
  return { ok: true };
}
