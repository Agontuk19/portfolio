import Link from "next/link";
import { HeaderFrame } from "./header-frame";
import { ArrowIcon } from "./icons";
import { NavLink } from "./nav-link";
import { PhoneMenu } from "./phone-menu";
import { Signature } from "./signature";

// In the order the sections appear on the home page.
const SECTIONS = [
  { href: "/#about", label: "About" },
  { href: "/experience", label: "Experience" },
  { href: "/projects", label: "Projects" },
  { href: "/#research", label: "Research" },
  { href: "/skills", label: "Skills" },
  // Always the home page's: its footer lists every profile.
  { href: "/#collaborate", label: "Contact" },
] as const;

type SiteHeaderProps = Readonly<{ name: string | null; email: string | null }>;

export function SiteHeader({ name, email }: SiteHeaderProps) {
  return (
    <HeaderFrame>
      <a
        href="#main"
        className="bg-sand text-ink absolute top-2 left-2 -translate-y-20 rounded-full px-5 py-3 font-semibold focus:translate-y-0"
      >
        Skip to content
      </a>
      <Link
        href="/"
        className="text-cream hover:text-sand flex min-h-11 shrink-0 items-center transition-colors duration-300"
      >
        <Signature className="animate-sign h-[42px] w-auto lg:h-[52px]" />
        <span className="sr-only">{name ?? "Home"}</span>
      </Link>

      <nav aria-label="Main" className="mx-auto hidden gap-5 md:flex lg:gap-7 xl:gap-10">
        {SECTIONS.map((section) => (
          <NavLink key={section.href} href={section.href}>
            {section.label}
          </NavLink>
        ))}
      </nav>

      {/* On a tablet the links need the room, and Contact leads to the email address. */}
      {email && (
        <a
          href={`mailto:${email}`}
          className="group/hello border-mist hover:bg-sand hover:text-ink hover:border-sand hidden min-h-11 items-center rounded-full border-[1.5px] px-5 text-base font-semibold whitespace-nowrap text-white transition-colors duration-300 lg:inline-flex"
        >
          Say hello
          <ArrowIcon className="ml-2 inline-block size-4 align-[-2px] transition-transform duration-300 group-hover/hello:translate-x-1" />
        </a>
      )}

      <PhoneMenu>
        <nav aria-label="Main" className="px-6 pt-2">
          <ul>
            {SECTIONS.map((section, index) => (
              <li
                key={section.href}
                className="border-line animate-rise border-b last:border-b-0 [animation-duration:0.45s]"
                style={{ animationDelay: `${String(60 + index * 35)}ms` }}
              >
                <NavLink
                  href={section.href}
                  className="group/row aria-[current=page]:text-sand flex min-h-[58px] items-center justify-between py-0 text-[1.5rem] font-semibold tracking-[-0.02em] after:hidden"
                >
                  {section.label}
                  <ArrowIcon className="text-accent-bar size-5 shrink-0 transition-transform duration-300 group-hover/row:translate-x-1 group-aria-[current=page]/row:hidden" />
                  <span
                    className="bg-sand mr-1.5 hidden size-2.5 rounded-full group-aria-[current=page]/row:block"
                    aria-hidden="true"
                  />
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {email && (
          <div className="relative mt-1 px-6 pt-9 pb-6">
            {/* The curve that runs through the pages closes the menu too. */}
            <svg
              viewBox="0 0 350 120"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full"
              aria-hidden="true"
            >
              <path d="M0 22C95 22 130 42 205 36S300 11 350 11V120H0Z" className="fill-chip" />
              <path
                d="M0 12C95 12 130 32 205 26S300 2 350 2"
                fill="none"
                className="stroke-accent-bar"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <a
              href={`mailto:${email}`}
              className="bg-sand text-ink hover:bg-cream relative flex min-h-[52px] items-center justify-center rounded-full text-lg font-semibold transition-colors"
            >
              Say hello
              <ArrowIcon />
            </a>
          </div>
        )}
      </PhoneMenu>
    </HeaderFrame>
  );
}
