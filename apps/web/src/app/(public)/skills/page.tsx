import type { Metadata } from "next";
import { connection } from "next/server";
import { PageEnd } from "@/components/page-end";
import { SectionHeading } from "@/components/section-heading";
import { UnavailableNotice } from "@/components/unavailable-notice";
import { loadProjects } from "@/features/projects/data";
import { Arsenal } from "@/features/skills/arsenal";
import { loadSkillGroups } from "@/features/skills/data";
import { pageMetadata } from "@/features/profile/page-metadata";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata(
    "/skills",
    "Skills",
    (name) => `The tools ${name} works with, each tied to the projects where it was used.`,
  );
}

export default async function SkillsPage() {
  await connection();
  const [groups, projects] = await Promise.all([loadSkillGroups(), loadProjects()]);
  return (
    <div className="bg-cream">
      <div className="mx-auto max-w-[1440px] px-[22px] pt-14 pb-20 md:px-10 lg:px-[50px] lg:pb-28">
        <SectionHeading
          level={1}
          id="skills-title"
          title="Skills"
          intro="Every tool I work with, tied to the projects where I used it."
        />
        <div className="mt-10">
          {!groups.ok ? (
            <UnavailableNotice />
          ) : groups.value.length === 0 ? (
            <p role="status" className="text-slate text-lg">
              No skills are listed yet.
            </p>
          ) : (
            <Arsenal
              groups={groups.value}
              projects={projects.ok ? projects.value.items : []}
              headingLevel={2}
            />
          )}
        </div>
      </div>
      <PageEnd />
    </div>
  );
}
