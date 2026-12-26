import type { Metadata } from "next";
import { AboutEditor } from "@/features/profile/manage/about-editor";
import { loadProfile } from "@/features/profile/data";
import { apiCall } from "@/lib/api/client";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "About" };

export default async function ManageAboutPage() {
  const { token } = await requireSession();
  const [about, profile] = await Promise.all([
    apiCall("get", "/api/v1/admin/about", { token }),
    loadProfile(),
  ]);
  const name = profile.ok ? profile.value?.display_name : undefined;
  return <AboutEditor markdown={about.about_markdown ?? ""} name={name ?? ""} />;
}
