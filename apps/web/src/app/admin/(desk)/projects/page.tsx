import type { Metadata } from "next";
import { listManagedProjects } from "@/features/projects/manage/data";
import { ManagedProjects } from "@/features/projects/manage/managed-projects";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Projects" };

export default async function ManageProjectsPage() {
  const { token } = await requireSession();
  return <ManagedProjects projects={await listManagedProjects(token)} />;
}
