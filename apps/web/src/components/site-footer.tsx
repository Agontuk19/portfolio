import { DotGrid, Plus } from "./decor";
import { groupLinks, mainLinks, siteOf, type FooterLink } from "./footer-links";
import { HomeOnly } from "./home-only";
import { ArrowIcon } from "./icons";

type SiteFooterProps = Readonly<{
  name: string | null;
  email: string | null;
  links: readonly FooterLink[];
}>;

/** Every profile, under its group: one row on a wide screen, stacked groups on a phone. */
function Profiles({ links }: Readonly<{ links: readonly FooterLink[] }>) {
  return (
    <div className="mx-2.5 mt-9 flex flex-col gap-7 md:flex-row md:flex-wrap md:gap-x-12 xl:justify-between">
      {groupLinks(links).map((group) => (
        <div key={group.name}>
          <h3 className="text-mist text-base font-medium">{group.name}</h3>
          <ul className="mt-3 flex flex-wrap gap-2.5">
            {group.links.map((link) => {
              const { mark } = siteOf(link.url);
              return (
                <li key={link.url}>
                  <a
                    href={link.url}
                    rel="me noopener noreferrer"
                    className="border-line bg-navy-deep hover:border-sand hover:bg-sand hover:text-ink flex min-h-11 items-center gap-2.5 rounded-full border px-4 text-base font-medium transition-colors duration-300"
                  >
                    {mark && (
                      <svg
                        viewBox="0 0 24 24"
                        className="size-[18px] fill-current"
                        aria-hidden="true"
                      >
                        <path d={mark} />
                      </svg>
                    )}
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function SiteFooter({ name, email, links }: SiteFooterProps) {
  const copyright = name && (
    <p className="text-haze text-[0.9375rem] sm:ml-auto">
      © {new Date().getFullYear()} {name}
    </p>
  );
  return (
    // Overlaps the page by a pixel, so no thin line shows where a curve runs into it.
    <footer className="bg-navy relative -mt-px text-white">
      <div className="mx-auto max-w-[1440px] px-4 pt-4 pb-10 lg:px-11">
        <section
          aria-labelledby="collaborate"
          className="border-line bg-navy-deep relative flex flex-col gap-6 overflow-hidden rounded-[28px] border px-7 py-9 lg:min-h-[170px] lg:flex-row lg:items-center lg:px-[50px] lg:py-0"
        >
          <svg
            viewBox="0 0 520 170"
            className="absolute top-0 right-0 hidden h-full xl:block"
            aria-hidden="true"
          >
            <circle cx="330" cy="230" r="170" className="fill-[#28324a]" />
            <circle cx="330" cy="230" r="215" fill="none" className="stroke-line" strokeWidth="2" />
            <DotGrid x={120} y={40} columns={5} rows={4} />
            <Plus x={470} y={40} size={8} />
          </svg>
          <div className="relative flex-1">
            <h2
              id="collaborate"
              className="text-4xl font-bold tracking-[-0.02em] lg:text-[2.75rem]"
            >
              Let’s collaborate!
            </h2>
            <p className="text-fog mt-3 max-w-[520px] text-lg leading-[1.45] lg:text-[1.1875rem]">
              I’m always open to talking about AI projects, research and opportunities to learn.
            </p>
          </div>
          {email && (
            <a
              href={`mailto:${email}`}
              className="bg-sand text-ink hover:bg-cream relative inline-flex min-h-[52px] items-center self-start rounded-full px-[26px] text-lg font-semibold transition-colors lg:self-center xl:mr-[330px]"
            >
              Get in Touch
              <ArrowIcon />
            </a>
          )}
        </section>

        <HomeOnly
          elsewhere={
            <div className="border-line mx-2.5 mt-9 flex flex-col gap-5 border-t pt-6 sm:flex-row sm:items-center sm:gap-10">
              <ul className="flex flex-wrap gap-x-10 gap-y-3">
                {mainLinks(links).map((link) => (
                  <li key={link.url}>
                    <a
                      href={link.url}
                      rel="me noopener noreferrer"
                      className="hover:text-sand text-[1.0625rem] font-medium"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
                {email && (
                  <li>
                    <a
                      href={`mailto:${email}`}
                      className="hover:text-sand text-[1.0625rem] font-medium"
                    >
                      Email
                    </a>
                  </li>
                )}
              </ul>
              {copyright}
            </div>
          }
        >
          <Profiles links={links} />
          <div className="border-line mx-2.5 mt-9 flex flex-col gap-3 border-t pt-6 sm:flex-row sm:items-center sm:gap-10">
            {email && (
              <a
                href={`mailto:${email}`}
                className="hover:text-sand text-[1.0625rem] font-medium break-all"
              >
                {email}
              </a>
            )}
            {copyright}
          </div>
        </HomeOnly>
      </div>
    </footer>
  );
}
