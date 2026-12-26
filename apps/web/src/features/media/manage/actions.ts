"use server";

import { refresh, updateTag } from "next/cache";
import { tags } from "@/lib/api/cache";
import { apiCall } from "@/lib/api/client";
import { describeFailure } from "@/lib/api/save";
import { SIGNED_OUT, type SaveOutcome } from "@/lib/api/save-result";
import { findSession } from "@/lib/auth/session";

const REFUSALS = {
  not_found: { message: "This file no longer exists." },
  in_use: { message: "Something still uses this file. Remove it there first." },
} as const;

/** Changes an image's description everywhere the site shows it. */
export async function describeImage(id: string, altText: string): Promise<SaveOutcome> {
  const session = await findSession();
  if (!session) return SIGNED_OUT;
  try {
    await apiCall("patch", "/api/v1/admin/media/{media_id}", {
      token: session.token,
      path: { media_id: id },
      body: { alt_text: altText },
    });
  } catch (error) {
    return describeFailure(error, REFUSALS);
  }
  for (const tag of [tags.profile, tags.projects, tags.experiences]) updateTag(tag);
  refresh();
  return { ok: true };
}

/** Deletes a file that nothing uses, for good. */
export async function deleteFile(id: string): Promise<SaveOutcome> {
  const session = await findSession();
  if (!session) return SIGNED_OUT;
  try {
    await apiCall("delete", "/api/v1/admin/media/{media_id}", {
      token: session.token,
      path: { media_id: id },
    });
  } catch (error) {
    return describeFailure(error, REFUSALS);
  }
  refresh();
  return { ok: true };
}
