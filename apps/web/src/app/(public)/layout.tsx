import { connection } from "next/server";
import type { ReactNode } from "react";
import { LoadingScreen } from "@/components/loading-screen";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { UnavailableNotice } from "@/components/unavailable-notice";
import { VisitCounter } from "@/components/visit-counter";
import { loadProfile } from "@/features/profile/data";

export default async function PublicLayout({ children }: Readonly<{ children: ReactNode }>) {
  await connection();
  const loaded = await loadProfile();
  const profile = loaded.ok ? loaded.value : null;
  return (
    <>
      <LoadingScreen />
      <VisitCounter />
      <SiteHeader name={profile?.display_name ?? null} email={profile?.public_email ?? null} />
      {!loaded.ok && (
        <div className="bg-navy flow-root px-4">
          <UnavailableNotice tone="dark" />
        </div>
      )}
      <main id="main" tabIndex={-1} className="focus:outline-none">
        {children}
      </main>
      <SiteFooter
        name={profile?.display_name ?? null}
        email={profile?.public_email ?? null}
        links={profile?.links ?? []}
      />
    </>
  );
}
