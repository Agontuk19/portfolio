import "server-only";

import { apiCall, isNotFound } from "@/lib/api/client";
import type { Experience } from "../data";

// Reads for the owner are never cached, so that they are always current.

export async function listManagedExperiences(token: string): Promise<Experience[]> {
  return (await apiCall("get", "/api/v1/admin/experiences", { token })).items;
}

export async function findManagedExperience(token: string, id: string): Promise<Experience | null> {
  try {
    return await apiCall("get", "/api/v1/admin/experiences/{experience_id}", {
      token,
      path: { experience_id: id },
    });
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}
