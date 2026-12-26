"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { tags } from "@/lib/api/cache";
import { apiCall } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/load";
import { describeFailure } from "@/lib/api/save";
import { SIGNED_OUT, type SaveFailure, type SaveOutcome } from "@/lib/api/save-result";
import { findSession } from "@/lib/auth/session";

export type ProjectInput = Schemas["ProjectInput"];
export type Intent = "save" | "publish" | "unpublish";

export type SaveResult = SaveOutcome<{
  id: string;
  status: Schemas["AdminProject"]["status"];
  slugLocked: boolean;
}>;

const REFUSALS = {
  slug_taken: { message: "Another project already uses this web address.", field: "slug" },
  slug_locked: {
    message: "The web address cannot change once the project has been live.",
    field: "slug",
  },
  home_page_full: {
    message: "The home page already has three projects. Take one off it first.",
    field: "is_featured",
  },
  not_found: { message: "This project no longer exists." },
} as const;

const TRANSITIONS = {
  publish: "/api/v1/admin/projects/{project_id}/publish",
  unpublish: "/api/v1/admin/projects/{project_id}/unpublish",
} as const;

/**
 * Creates or saves a project, then publishes or hides it if asked. The arguments come from the
 * browser, so nothing here trusts them: the API checks the session and validates every field.
 */
export async function saveProject(
  id: string | null,
  input: ProjectInput,
  intent: Intent,
): Promise<SaveResult> {
  const session = await findSession();
  if (!session) return SIGNED_OUT;
  const { token } = session;
  let savedId = id;
  try {
    const saved =
      id === null
        ? await apiCall("post", "/api/v1/admin/projects", { token, body: input })
        : await apiCall("put", "/api/v1/admin/projects/{project_id}", {
            token,
            path: { project_id: id },
            body: input,
          });
    savedId = saved.id;
    const project =
      intent === "save"
        ? saved
        : await apiCall("post", TRANSITIONS[intent], {
            token,
            path: { project_id: saved.id },
          });
    return {
      ok: true,
      id: project.id,
      status: project.status,
      slugLocked: project.published_at !== null,
    };
  } catch (error) {
    return describeFailure(error, REFUSALS);
  } finally {
    // Also after a failure: the first of two steps may have changed what visitors see.
    if (savedId !== null) updateTag(tags.projects);
  }
}

/** Deletes a project for good. */
export async function deleteProject(id: string): Promise<SaveFailure | undefined> {
  const session = await findSession();
  if (!session) return SIGNED_OUT;
  const { token } = session;
  try {
    await apiCall("delete", "/api/v1/admin/projects/{project_id}", {
      token,
      path: { project_id: id },
    });
  } catch (error) {
    return describeFailure(error, REFUSALS);
  }
  updateTag(tags.projects);
  redirect("/admin/projects");
}
