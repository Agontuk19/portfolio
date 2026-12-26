import type { Metadata } from "next";
import { ResearchEditor } from "@/features/research/manage/research-editor";
import { apiCall } from "@/lib/api/client";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Research" };

export default async function ManageResearchPage() {
  const { token } = await requireSession();
  const { items } = await apiCall("get", "/api/v1/admin/research", { token });
  return <ResearchEditor works={items} />;
}
