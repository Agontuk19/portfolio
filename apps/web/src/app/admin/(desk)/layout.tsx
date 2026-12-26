import type { ReactNode } from "react";
import { ArrowUpRightIcon } from "@/components/icons";
import { LiquidEdge } from "@/components/liquid-edge";
import { Signature } from "@/components/signature";
import { signOut } from "@/features/auth/actions";
import { cn } from "@/lib/utils";
import { DeskLink } from "./desk-link";
import { DeskMore } from "./desk-more";

const SECTIONS = [
  { href: "/admin", label: "Overview" },
  // In the order of the website's own menu.
  { href: "/admin/about", label: "About" },
  { href: "/admin/experience", label: "Experience" },
  { href: "/admin/projects", label: "Projects" },
  { href: "/admin/research", label: "Research" },
  { href: "/admin/skills", label: "Skills" },
] as const;

/** What the site does not show as a section of its own. */
const TOOLS = [
  { href: "/admin/images", label: "Images" },
  { href: "/admin/password", label: "Password" },
] as const;

/** Leaves the dashboard, so it looks unlike the sections. A new tab keeps unsaved work open. */
function ViewSite({ className }: Readonly<{ className: string }>) {
  return (
    <a
      href="/"
      target="_blank"
      rel="noopener"
      className={cn(
        "group/site inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] px-5 font-semibold whitespace-nowrap transition-colors duration-300",
        className,
      )}
    >
      View site
      <ArrowUpRightIcon className="ml-2 inline-block size-4 transition-transform duration-300 group-hover/site:translate-x-0.5 group-hover/site:-translate-y-0.5" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function SignOut({ className }: Readonly<{ className: string }>) {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className={cn(
          "min-h-11 whitespace-nowrap transition-[color,translate] duration-300",
          className,
        )}
      >
        Sign out
      </button>
    </form>
  );
}

/**
 * The menu beside the dashboard's pages. Its edge leans towards the entry in use. On phones and
 * tablets it becomes a bar at the bottom, alive in the same way.
 */
export default function DeskLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="bg-cream min-h-screen pb-32 lg:pb-0 lg:pl-[232px]">
      <div className="flex items-center justify-between gap-4 px-5 pt-4 md:px-10 lg:hidden">
        <Signature className="text-navy w-28" />
        <div className="flex items-center gap-4">
          <DeskMore>
            {TOOLS.map(({ href, label }) => (
              <DeskLink key={href} href={href}>
                {label}
              </DeskLink>
            ))}
            <SignOut className="hover:text-white" />
          </DeskMore>
          <ViewSite className="border-navy hover:bg-navy hover:text-white" />
        </div>
      </div>
      <aside
        data-liquid
        className="bg-navy text-mist lg:animate-arrive fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [--arrive-x:-120%] lg:inset-y-0 lg:right-auto lg:flex lg:w-[180px] lg:flex-col lg:px-7 lg:py-9"
      >
        <LiquidEdge
          side="right"
          rest={14}
          reach={26}
          pearl
          className="fill-navy inset-y-0 left-[calc(100%-1px)] hidden h-full overflow-hidden lg:block"
        />
        <LiquidEdge
          side="top"
          rest={14}
          reach={16}
          pearl
          className="fill-navy inset-x-0 bottom-[calc(100%-1px)] w-full overflow-hidden lg:hidden"
        />
        <Signature className="text-cream hidden w-32 lg:block" />
        <nav
          aria-label="Dashboard"
          className="relative mx-auto flex max-w-[560px] justify-between lg:mx-0 lg:mt-14 lg:grid lg:justify-start lg:gap-2"
        >
          {SECTIONS.map(({ href, label }) => (
            <DeskLink key={href} href={href}>
              {label}
            </DeskLink>
          ))}
        </nav>
        <div className="relative mt-auto hidden gap-1 lg:grid lg:justify-items-start">
          <ViewSite className="border-steel text-cream hover:bg-sand hover:border-sand hover:text-ink mb-3 -ml-1" />
          <nav aria-label="Tools" className="grid justify-items-start gap-1">
            {TOOLS.map(({ href, label }) => (
              <DeskLink key={href} href={href}>
                {label}
              </DeskLink>
            ))}
          </nav>
          <SignOut className="text-lg hover:translate-x-1.5 hover:text-white" />
        </div>
      </aside>
      {children}
    </div>
  );
}
