import type { Metadata } from "next";
import { PasswordForm } from "@/features/auth/password-form";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Password" };

export default async function PasswordPage() {
  const { info } = await requireSession();
  return <PasswordForm email={info.email} />;
}
