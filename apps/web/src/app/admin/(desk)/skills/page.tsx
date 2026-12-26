import type { Metadata } from "next";
import { SkillsEditor } from "@/features/skills/manage/skills-editor";
import { apiCall } from "@/lib/api/client";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Skills" };

export default async function ManageSkillsPage() {
  const { token } = await requireSession();
  return <SkillsEditor initial={await apiCall("get", "/api/v1/admin/skill-board", { token })} />;
}
