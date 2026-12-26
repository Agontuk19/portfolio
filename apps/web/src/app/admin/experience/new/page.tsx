import type { Metadata } from "next";
import { ExperienceEditor } from "@/features/experience/manage/experience-editor";
import { EMPTY_FORM } from "@/features/experience/manage/form-state";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New role" };

export default async function NewExperiencePage() {
  await requireSession();
  return <ExperienceEditor id={null} initial={EMPTY_FORM} />;
}
