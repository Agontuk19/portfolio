import { connection } from "next/server";
import { PageEnd } from "@/components/page-end";
import { UnavailableNotice } from "@/components/unavailable-notice";
import { loadExperiences } from "@/features/experience/data";
import { ExperienceSection } from "@/features/experience/experience-section";
import { ActivitySection } from "@/features/github/activity-section";
import { AboutSection } from "@/features/profile/about-section";
import { loadProfile } from "@/features/profile/data";
import { Hero } from "@/features/profile/hero";
import { loadFeaturedProjects } from "@/features/projects/data";
import { WorkSection } from "@/features/projects/work-section";
import { ResearchSection } from "@/features/research/research-section";
import { ArsenalSection } from "@/features/skills/arsenal-section";
import { loadSkillGroups } from "@/features/skills/data";
import { getContributions } from "@/lib/github/contributions";

export default async function HomePage() {
  await connection();
  const [profile, experience, featured, skills, contributions] = await Promise.all([
    loadProfile(),
    loadExperiences(),
    loadFeaturedProjects(),
    loadSkillGroups(),
    getContributions(),
  ]);

  const projects = featured.ok ? featured.value.items : [];
  const groups = skills.ok ? skills.value : [];
  const experiences = experience.ok ? experience.value : [];
  const owner = profile.ok ? profile.value : null;
  const about = owner?.about_markdown;
  const research = owner?.research ?? [];

  return (
    <>
      <Hero profile={owner} workHref={projects.length > 0 ? "#work" : null} />
      {(!experience.ok || !featured.ok || !skills.ok) && (
        <div className="bg-cream flow-root px-4">
          <UnavailableNotice />
        </div>
      )}
      {/* Sections without content are left out. */}
      {about && <AboutSection markdown={about} name={owner.display_name} />}
      {experiences.length > 0 && <ExperienceSection experiences={experiences} />}
      {projects.length > 0 && (
        <WorkSection
          projects={projects}
          from={experiences.length > 0 ? "steel" : "cream"}
          into={research.length > 0 ? "fog" : "cream"}
        />
      )}
      {research.length > 0 && <ResearchSection works={research} />}
      {groups.length > 0 && <ArsenalSection groups={groups} />}
      {contributions && <ActivitySection contributions={contributions} />}
      <PageEnd />
    </>
  );
}
