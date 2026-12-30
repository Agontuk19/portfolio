import { describeOwner, shortName } from "./describe";
import type { Schemas } from "@/lib/api/load";

type Json = Readonly<Record<string, unknown>>;

const personId = (site: string) => `${site}/#person`;
const websiteId = (site: string) => `${site}/#website`;

/**
 * Tells search engines who the site is about, in the vocabulary of schema.org. The links to the
 * owner's accounts are what separates them from other people with the same name.
 */
export function ownerData(
  site: string,
  profile: Schemas["Profile"],
  projects: readonly Schemas["ProjectSummary"][],
): Json {
  const name = profile.display_name;
  const topics = [...new Set(projects.flatMap(({ area }) => area ?? []))];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": websiteId(site),
        url: `${site}/`,
        name,
        alternateName: shortName(name),
        publisher: { "@id": personId(site) },
      },
      {
        "@type": "ProfilePage",
        "@id": `${site}/#profile`,
        url: `${site}/`,
        name,
        dateModified: profile.updated_at,
        isPartOf: { "@id": websiteId(site) },
        mainEntity: {
          "@type": "Person",
          "@id": personId(site),
          name,
          alternateName: shortName(name),
          description: describeOwner(profile),
          url: `${site}/`,
          image: profile.portrait ? `${site}${profile.portrait.url}` : undefined,
          knowsAbout: topics.length > 0 ? topics : undefined,
          sameAs: profile.links.map(({ url }) => url),
        },
      },
    ],
  };
}

/** Credits a project to the owner. */
export function projectData(
  site: string,
  project: Schemas["ProjectDetail"],
  owner: string | undefined,
): Json {
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: project.summary,
    url: `${site}/projects/${project.slug}`,
    image: project.cover ? `${site}${project.cover.url}` : undefined,
    datePublished: project.published_at,
    dateModified: project.updated_at,
    keywords: project.skills.map(({ name }) => name).join(", ") || undefined,
    author: owner
      ? { "@type": "Person", "@id": personId(site), name: owner, url: `${site}/` }
      : undefined,
    isPartOf: { "@id": websiteId(site) },
  };
}

/** JSON that cannot close the script element it is placed in. */
export function asScript(data: Json): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
