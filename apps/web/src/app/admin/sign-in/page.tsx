import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Signature } from "@/components/signature";
import { SignInForm } from "@/features/auth/sign-in-form";
import { findSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage() {
  // An unreachable API should still show the form, which then explains the problem.
  if (await findSession().catch(() => null)) redirect("/admin");
  return (
    <main className="bg-navy relative isolate grid min-h-svh content-center justify-items-center gap-9 overflow-hidden px-6 pt-10 pb-36 text-white md:gap-14 md:pb-52 lg:justify-items-stretch lg:px-[9vw] lg:pt-16 lg:pb-40 lg:grid-cols-[430px_1fr] lg:items-center lg:gap-[6vw]">
      <Signature className="animate-sign text-cream w-52 md:w-80 lg:order-2 lg:mb-24 lg:w-full lg:max-w-[720px]" />
      <SignInForm />
    </main>
  );
}
