import Link from "next/link";
import type { ReactNode } from "react";

export const PILL =
  "min-h-11 rounded-full px-5 font-semibold whitespace-nowrap transition-[background-color,border-color,color,scale] duration-300 active:scale-[0.97] disabled:opacity-60";
export const QUIET =
  "min-h-11 font-semibold underline underline-offset-4 hover:no-underline disabled:opacity-50";

/** The main step on a page of the dashboard. It fills up like the tide on the sign-in page. */
export function TideLink({ href, children }: Readonly<{ href: string; children: ReactNode }>) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="group/new bg-navy hover:text-ink relative isolate inline-flex min-h-13 items-center overflow-hidden rounded-full px-6 md:px-7 font-semibold whitespace-nowrap text-white transition-[color,scale] duration-300 active:scale-[0.97]"
    >
      <svg
        viewBox="0 0 200 100"
        preserveAspectRatio="none"
        className="fill-sand absolute inset-x-0 top-full -z-10 h-[170%] w-full transition-transform duration-500 ease-out group-hover/new:-translate-y-[82%] group-focus-visible/new:-translate-y-[82%]"
        aria-hidden="true"
      >
        <path d="M0 14C40 -6 70 -2 104 12S170 26 200 6V100H0Z" />
      </svg>
      {children}
    </Link>
  );
}
