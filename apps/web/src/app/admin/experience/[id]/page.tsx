import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findManagedExperience } from "@/features/experience/manage/data";
import { ExperienceEditor } from "@/features/experience/manage/experience-editor";
import { formFrom } from "@/features/experience/manage/form-state";
import { requireSession } from "@/lib/auth/session";
import { isUuid } from "@/lib/format";

export const metadata: Metadata = { title: "Edit role" };

export default async function EditExperiencePage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const { token } = await requireSession();
  if (!isUuid(id)) notFound();
  const experience = await findManagedExperience(token, id);
  if (!experience) notFound();
  return <ExperienceEditor id={id} initial={formFrom(experience)} />;
}
