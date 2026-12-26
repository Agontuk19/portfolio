"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { tags } from "@/lib/api/cache";
import { apiCall } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/load";
import { describeFailure } from "@/lib/api/save";
import { SIGNED_OUT, type SaveFailure, type SaveOutcome } from "@/lib/api/save-result";
import { findSession } from "@/lib/auth/session";

const REFUSALS = { not_found: { message: "This role no longer exists." } } as const;

/** Creates or saves a role with its events. The API checks the session and every field. */
export async function saveExperience(
  id: string | null,
  body: Schemas["ExperienceInput"],
): Promise<SaveOutcome<{ id: string }>> {
  const session = await findSession();
  if (!session) return SIGNED_OUT;
  const { token } = session;
  try {
    const saved =
      id === null
        ? await apiCall("post", "/api/v1/admin/experiences", { token, body })
        : await apiCall("put", "/api/v1/admin/experiences/{experience_id}", {
            token,
            path: { experience_id: id },
            body,
          });
    updateTag(tags.experiences);
    return { ok: true, id: saved.id };
  } catch (error) {
    return describeFailure(error, REFUSALS);
  }
}

/** Deletes a role for good, then opens the list. */
export async function deleteExperience(id: string): Promise<SaveFailure | undefined> {
  const session = await findSession();
  if (!session) return SIGNED_OUT;
  try {
    await apiCall("delete", "/api/v1/admin/experiences/{experience_id}", {
      token: session.token,
      path: { experience_id: id },
    });
  } catch (error) {
    return describeFailure(error, REFUSALS);
  }
  updateTag(tags.experiences);
  redirect("/admin/experience");
}
