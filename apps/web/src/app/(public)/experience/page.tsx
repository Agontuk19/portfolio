import type { Metadata } from "next";
import { connection } from "next/server";
import { UnavailableNotice } from "@/components/unavailable-notice";
import { loadExperiences } from "@/features/experience/data";
import { ExperiencePage } from "@/features/experience/experience-page";

export const metadata: Metadata = { title: "Experience" };

export default async function Page() {
  await connection();
  const experiences = await loadExperiences();
  if (!experiences.ok) {
    return (
      <div className="bg-cream px-[22px] py-20 md:px-10">
        <h1 className="sr-only">Experience</h1>
        <UnavailableNotice />
      </div>
    );
  }
  return <ExperiencePage experiences={experiences.value} />;
}
