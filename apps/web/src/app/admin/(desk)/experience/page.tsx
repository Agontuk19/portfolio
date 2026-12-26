import type { Metadata } from "next";
import { listManagedExperiences } from "@/features/experience/manage/data";
import { ManagedExperiences } from "@/features/experience/manage/managed-experiences";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Experience" };

export default async function ManageExperiencePage() {
  const { token } = await requireSession();
  return <ManagedExperiences experiences={await listManagedExperiences(token)} />;
}
