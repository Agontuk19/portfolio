import type { Metadata } from "next";
import { connection } from "next/server";
import { UnavailableNotice } from "@/components/unavailable-notice";
import { loadExperiences } from "@/features/experience/data";
import { ExperiencePage } from "@/features/experience/experience-page";
import { pageMetadata } from "@/features/profile/page-metadata";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata(
    "/experience",
    "Experience",
    (name) =>
      `The roles of ${name}, with the workshops, seminars and competitions that came with them.`,
  );
}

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
